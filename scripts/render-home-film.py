"""Render the Power Baterias concept film with Blender 4.3.

The film uses 112 natively rendered 768×432 frames at 8 fps. To render
the same sequence from the repository root:

  blender -b -t 2 -P scripts/render-home-film.py -- --frames-dir /tmp/power-film/raw

Denoise the graded PNG sequence with Intel Open Image Denoise 2.4 if available:

  blender -b -P scripts/render-home-film.py -- --frames-dir /tmp/power-film/raw \
    --denoiser /path/to/oidnDenoise --clean-dir /tmp/power-film/clean

Encode the cleaned sequence at 896×504 and 24 fps using FFmpeg:

  mkdir -p public/assets/videos
  film_filter='tpad=stop_mode=clone:stop_duration=0.25,minterpolate=fps=24'
  film_filter="$film_filter,scale=896:504:flags=lanczos,fade=t=in:d=0.78:color=0x090b0c"
  film_filter="$film_filter,fade=t=out:st=13.33:d=0.62:color=0x090b0c,format=yuv420p"
  ffmpeg -framerate 8 -i /tmp/power-film/clean/%04d.png -vf "$film_filter" \
    -t 14 -c:v libvpx-vp9 -b:v 0 -crf 33 -g 48 -row-mt 1 -an public/assets/videos/home-cinematic.webm
  ffmpeg -framerate 8 -i /tmp/power-film/clean/%04d.png -vf "$film_filter" \
    -t 14 -c:v libx264 -crf 21 -g 48 -preset medium -movflags +faststart -an public/assets/videos/home-cinematic.mp4

The Sport Sedan model is by vinish.dev, CC BY 4.0, with the hood adaptation
already tracked in the repository. The garage, haze, lighting, engine bay
and battery are illustrative. Blender, ImageMagick, Intel Open Image Denoise
and FFmpeg are offline production tools and are absent from the site build.
"""
import argparse
import math
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

import bpy
from mathutils import Quaternion, Vector


DURATION = 14
ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL = ROOT / 'public/assets/models/sport-sedan-hood.glb'


def smooth(value):
    value = max(0, min(1, value))
    return value * value * (3 - 2 * value)


def transition(value, start, end):
    return smooth((value - start) / (end - start))


def aim(object, target):
    object.rotation_euler = (Vector(target) - object.location).to_track_quat('-Z', 'Y').to_euler()


def material(name, color, roughness=.4, metallic=0, texture=None):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    nodes = result.node_tree.nodes
    links = result.node_tree.links
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    if texture:
        low, high, scale, strength, depth = texture
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 2.5
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = (low, low, low, 1)
        ramp.color_ramp.elements[1].color = (high, high, high, 1)
        links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], shader.inputs['Roughness'])
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = strength
        bump.inputs['Distance'].default_value = depth
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    return result


def box(name, at, size, surface, *, bevel=0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    object = bpy.context.object
    object.name = name
    object.dimensions = size
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        modifier = object.modifiers.new('Bordas usinadas', 'BEVEL')
        modifier.width = bevel
        modifier.segments = 3
        object.modifiers.new('Normais suavizadas', 'WEIGHTED_NORMAL')
    object.data.materials.append(surface)
    object.parent = parent
    return object


def cylinder(name, at, radius, depth, surface, parent, vertices=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=at)
    object = bpy.context.object
    object.name = name
    object.data.materials.append(surface)
    object.parent = parent
    return object


def hose(name, coordinates, radius, surface, parent):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 12
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(coordinates) - 1)
    for point, position in zip(spline.bezier_points, coordinates):
        point.co = position
        point.handle_left_type = 'AUTO'
        point.handle_right_type = 'AUTO'
    object = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(object)
    object.data.materials.append(surface)
    object.parent = parent
    return object


def light(name, kind, at, target, energy, color, size=1, width=1, parent=None):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    object = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(object)
    object.location = at
    object.parent = parent
    aim(object, target)
    if kind == 'AREA':
        data.shape = 'RECTANGLE'
        data.size = size
        data.size_y = width
    else:
        data.shadow_soft_size = .10
        data.spot_size = math.radians(size)
        data.spot_blend = width
    return object


def build_garage():
    concrete = material('Concreto escuro', (.034, .038, .041), .84, texture=(.64, .91, 11, .19, .043))
    slabs = material('Asfalto úmido', (.026, .030, .033), .22, .14, (.08, .36, 290, .11, .018))
    joints = material('Juntas de dilatação', (.012, .013, .014), .92)
    roof = material('Teto', (.022, .024, .026), .76)
    fixture = material('Difusor fosco', (.65, .68, .7))
    fixture_shader = fixture.node_tree.nodes['Principled BSDF']
    fixture_shader.inputs['Emission Color'].default_value = (.76, .86, 1, 1)
    fixture_shader.inputs['Emission Strength'].default_value = 1.6

    box('Piso', (0, 0, -.142), (126, 65, .28), slabs)
    box('Parede de fundo', (0, 5.8, 1.95), (126, .35, 4.4), concrete)
    box('Teto', (0, -5, 4.12), (126, 34, .30), roof)
    for x in range(-24, 34, 4):
        box('Coluna de concreto', (x, 5.52, 1.94), (.46, .65, 4), concrete)
        box('Junta de painel', (x + 2, 5.61, 1.95), (.018, .02, 4), joints)
    for y in [-3.25, 1.0, 5.16]:
        box('Viga', (0, y, 3.91), (126, .32, .33), concrete)
    for x in [-9.6, 1.2, 9.6, 18.0]:
        box('Luminária embutida', (x, 1.0, 3.735), (1.8, .065, .028), fixture)
    for x in [-10, 10]:
        box('Junta de piso', (x, -4.1, .0001), (.018, 19, .002), joints)

    light('Área principal', 'AREA', (.7, -3.4, 3.57), (0, -.15, .68), 670, (.86, .92, 1), 4.2, .92)
    light('Recorte da carroceria', 'AREA', (-.2, 2.9, 3.58), (0, -.43, .58), 530, (.75, .87, 1), 4.5, .32)
    light('Preenchimento lateral', 'AREA', (-5.4, -.25, 2.82), (0, .16, .8), 210, (.8, .9, 1), 3.8, .7)
    light('Reflexo verde', 'AREA', (1.15, 3.24, 1.02), (0, .35, .42), 53, (.36, 1, .23), 2.7, .15)
    light('Luz distante', 'AREA', (6.1, 4.7, 2.6), (5.4, 5.62, 1.4), 35, (.62, .76, .84), 3.4, .24)
    world = bpy.data.worlds.new('Ambiente escuro')
    world.use_nodes = True
    background = world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = (.20, .26, .30, 1)
    background.inputs['Strength'].default_value = .12
    bpy.context.scene.world = world


def build_engine(car):
    """Recreate the repository's illustrative tray inside the measured hood volume."""
    plastic = material('Polipropileno do cofre', (.025, .026, .028), .55)
    casing = material('Tampa do motor', (.044, .048, .052), .39, .06)
    alloy = material('Alumínio usinado', (.34, .36, .38), .47, .71)
    steel = material('Aço dos terminais', (.40, .43, .46), .28, .78)
    rubber = material('Mangueiras e vedações', (.016, .017, .018), .63)
    red = material('Proteção do positivo', (.43, .017, .01), .39)
    ochre = material('Tampa de óleo', (.63, .37, .015), .5)
    translucent = material('Reservatório', (.60, .64, .55), .44)

    bay = bpy.data.objects.new('Conjunto ilustrativo do cofre', None)
    bpy.context.scene.collection.objects.link(bay)
    bay.parent = car
    box('Base do cofre', (0, -1.52, .37), (1.07, 1.04, .07), plastic, bevel=.012, parent=bay)
    box('Motor transversal', (-.15, -1.48, .55), (.52, .43, .31), alloy, bevel=.026, parent=bay)
    box('Tampa do motor', (-.15, -1.50, .731), (.55, .44, .076), casing, bevel=.029, parent=bay)
    for index in range(6):
        box('Nervura da tampa', (-.17, -1.68 + index * .046, .772), (.44, .009, .014), plastic, bevel=.003, parent=bay)
    cylinder('Tampa do reservatório de óleo', (-.31, -1.38, .79), .029, .018, ochre, bay)
    for x in [-.52, .52]:
        cylinder('Torre do amortecedor', (x, -1.20, .62), .071, .24, casing, bay)
        for index in range(3):
            angle = index * math.tau / 3
            cylinder('Parafuso da torre', (x + math.cos(angle) * .044, -1.2 + math.sin(angle) * .044, .748), .011, .015, steel, bay, 6)
    box('Caixa de fusíveis', (.385, -1.31, .648), (.23, .15, .16), plastic, bevel=.012, parent=bay)
    box('Reservatório de expansão', (-.42, -1.80, .55), (.13, .20, .19), translucent, bevel=.025, parent=bay)
    cylinder('Tampa do reservatório', (-.43, -1.79, .656), .028, .027, plastic, bay)
    box('Travessa', (0, -1.98, .61), (1.06, .059, .051), plastic, bevel=.009, parent=bay)
    for x in [-.30, -.20, -.10, 0.0]:
        hose('Duto do coletor', [(x, -1.72, .65), (x, -1.82, .56), (x - .02, -1.86, .45)], .027, alloy, bay)
    hose('Mangueira de ar', [(.10, -1.46, .64), (.29, -1.49, .66), (.49, -1.44, .57), (.51, -1.27, .54)], .04, rubber, bay)
    hose('Mangueira de arrefecimento', [(-.43, -1.89, .52), (-.40, -1.96, .49), (-.20, -1.90, .49), (-.07, -1.80, .55)], .021, rubber, bay)
    box('Bandeja', (.375, -1.71, .52), (.29, .18, .023), plastic, bevel=.012, parent=bay)
    for x in [.226, .524]:
        box('Aba da bandeja', (x, -1.71, .543), (.02, .185, .047), plastic, bevel=.006, parent=bay)

    battery = bpy.data.objects.new('Bateria ilustrativa sem marca', None)
    bpy.context.scene.collection.objects.link(battery)
    battery.parent = bay
    box('Caixa da bateria', (0, 0, .076), (.235, .152, .152), plastic, bevel=.011, parent=battery)
    box('Tampa da bateria', (0, 0, .157), (.242, .154, .024), casing, bevel=.005, parent=battery)
    box('Etiqueta neutra', (0, -.077, .088), (.178, .002, .067), alloy, bevel=.001, parent=battery)
    for x in [-.07, 0, .07]:
        for y in [-.022, .022]:
            cylinder('Tampão', (x, y, .172), .012, .007, plastic, battery)
    for x, cap in [(-.091, red), (.091, rubber)]:
        cylinder('Proteção de terminal', (x, -.047, .174), .020, .014, cap, battery)
        cylinder('Terminal cônico', (x, -.047, .193), .011, .034, steel, battery)
    return bay, battery


def build_haze():
    haze = bpy.data.materials.new('Névoa baixa')
    haze.use_nodes = True
    nodes = haze.node_tree.nodes
    links = haze.node_tree.links
    nodes.remove(nodes['Principled BSDF'])
    coordinate = nodes.new('ShaderNodeTexCoord').outputs['Generated']
    cloud = nodes.new('ShaderNodeTexNoise')
    cloud.inputs['Scale'].default_value = 6
    cloud.inputs['Detail'].default_value = 3
    links.new(coordinate, cloud.inputs['Vector'])
    radius = nodes.new('ShaderNodeVectorMath')
    radius.operation = 'DISTANCE'
    radius.inputs[1].default_value = (.5, .5, .5)
    links.new(coordinate, radius.inputs[0])
    mask = nodes.new('ShaderNodeMapRange')
    mask.inputs['From Min'].default_value = .075
    mask.inputs['From Max'].default_value = .5
    mask.inputs['To Min'].default_value = 1
    mask.inputs['To Max'].default_value = 0
    links.new(radius.outputs['Value'], mask.inputs['Value'])
    shape = nodes.new('ShaderNodeMath')
    shape.operation = 'MULTIPLY'
    links.new(mask.outputs['Result'], shape.inputs[0])
    links.new(cloud.outputs['Fac'], shape.inputs[1])
    opacity = nodes.new('ShaderNodeMath')
    opacity.operation = 'MULTIPLY'
    links.new(shape.outputs[0], opacity.inputs[0])
    volume = nodes.new('ShaderNodeVolumePrincipled')
    volume.inputs['Color'].default_value = (.49, .56, .59, 1)
    volume.inputs['Anisotropy'].default_value = .2
    links.new(opacity.outputs[0], volume.inputs['Density'])
    links.new(volume.outputs['Volume'], nodes['Material Output'].inputs['Volume'])
    puff = box('Névoa atmosférica atrás do carro', (.28, 2.52, .40), (3.2, 1.65, .99), haze)
    return puff, opacity.inputs[1]


def surface(name):
    return bpy.data.materials[name].node_tree.nodes['Principled BSDF']


def animate(scene, args):
    bpy.ops.import_scene.gltf(filepath=str(args.model))
    car = bpy.data.objects['Body']
    hood = bpy.data.objects['Hood']
    hood_rotation = hood.matrix_basis.to_quaternion()
    wheels = [(bpy.data.objects[name], bpy.data.objects[name].matrix_basis.to_quaternion())
              for name in ('Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR')]
    paint = surface('Paint_Grey')
    paint.inputs['Base Color'].default_value = (.013, .017, .021, 1)
    paint.inputs['Metallic'].default_value = .64
    paint.inputs['Roughness'].default_value = .22
    paint.inputs['Coat Weight'].default_value = .60
    paint.inputs['Coat Roughness'].default_value = .14
    for name, color in [('LED', (.82, .91, 1, 1)), ('Projector', (.70, .85, 1, 1))]:
        surface(name).inputs['Emission Color'].default_value = color
    smoked = surface('Plate')
    for link in list(smoked.inputs['Base Color'].links):
        smoked.id_data.links.remove(link)
    smoked.inputs['Base Color'].default_value = (.019, .021, .024, 1)

    build_garage()
    bay, battery = build_engine(car)
    haze, haze_amount = build_haze()
    headlights = [
        light('Facho de farol', 'SPOT', (x, -2.17, .65), (x * 1.28, -10.7, .05),
              0, (.78, .88, 1), 30, .68, parent=car)
        for x in (-.60, .60)
    ]
    engine_light = light('Luz de trabalho', 'AREA', (-.3, -3.25, 2.9), (.35, -1.65, .63),
                         0, (.88, .94, 1), 1.4, .6)

    camera = bpy.data.objects.new('Câmera', bpy.data.cameras.new('Câmera'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.lens = 48
    camera.data.clip_end = 100

    def position_frame(frame):
        t = (frame - 1) / args.fps
        approach = transition(t, 0.1, 4.2)
        cofre = transition(t, 5.9, 7.13) * (1 - transition(t, 8.41, 9.55))
        angle = transition(t, 4.2, 6.1) * (1 - transition(t, 8.5, 9.6))
        main_camera = Vector((-7.9 + .83 * approach, -8.85 + .54 * approach, 2.09 + .18 * angle))
        detail_camera = Vector((.06 + .18 * transition(t, 7, 8.45), -3.92, 2.39))
        camera.location = main_camera.lerp(detail_camera, cofre)
        target = Vector((0, -.32, .68)).lerp(Vector((.24, -1.63, .67)), cofre)
        aim(camera, target)
        camera.data.shift_x = -.21 + .015 * cofre
        camera.data.shift_y = -.032 + .026 * cofre
        camera.data.lens = 46 + 1.7 * approach - 9.4 * cofre

        open_phase = transition(t, 6.01, 7.05) * (1 - transition(t, 8.31, 9.43))
        hood.rotation_mode = 'QUATERNION'
        hood.rotation_quaternion = Quaternion((1, 0, 0), -1.22 * open_phase) @ hood_rotation
        bay.hide_render = open_phase < .25
        for part in bay.children_recursive:
            part.hide_render = bay.hide_render
        battery_active = 6.83 <= t <= 9.27 and not bay.hide_render
        for part in battery.children:
            part.hide_render = not battery_active
        battery.location = (.375, -1.71, .535 + .45 * (1 - transition(t, 7.12, 8.18)))
        engine_light.data.energy = 90 * open_phase

        # Two uneven attempts, separated by darkness. Avoid rapid flash patterns.
        first = transition(t, 2.22, 2.46) * (1 - transition(t, 2.63, 2.94))
        second = transition(t, 3.13, 3.33) * (1 - transition(t, 3.61, 4.08))
        attempt = .76 * first + .37 * second
        recover = transition(t, 9.35, 9.96)
        panel = surface('Screens').inputs['Emission Strength']
        panel.default_value = .038 + attempt * 1.3 + recover * .8
        surface('LED').inputs['Emission Strength'].default_value = .11 + attempt * 1.7 + recover * 3.75
        surface('Projector').inputs['Emission Strength'].default_value = .03 + attempt * .3 + recover * .98
        surface('LED_Red').inputs['Emission Strength'].default_value = .18 + attempt * .52 + recover * 1.0
        for beam in headlights:
            beam.data.energy = 2 + attempt * 34 + recover * 117

        mist = transition(t, 4.13, 5.1) * (1 - transition(t, 5.95, 6.94))
        haze.hide_render = mist == 0
        haze_amount.default_value = .62 * mist
        haze.location.x = .28 - .58 * transition(t, 4.1, 6.9)
        haze.location.z = .34 + .31 * transition(t, 4.1, 6.9)

        drive = max(0, min(1, (t - 11.0) / 3.0))
        distance = 9.8 * drive ** 1.82
        car.location.y = -distance
        for wheel, neutral in wheels:
            wheel.rotation_mode = 'QUATERNION'
            wheel.rotation_quaternion = Quaternion((1, 0, 0), distance / .345) @ neutral

        # Short black dissolve hides the physical reset at the loop boundary.
        scene.view_settings.exposure = -.46 - 6.3 * (
            1 - transition(t, 0, .35) + transition(t, 13.37, 13.87)
        )

    bpy.app.handlers.frame_change_pre.append(lambda changing_scene, *_: position_frame(changing_scene.frame_current))
    return position_frame


def denoise_frames(args):
    image_tool = shutil.which('magick') or shutil.which('convert')
    if not image_tool:
        raise RuntimeError('ImageMagick is required to convert the source frames to PFM.')
    args.clean_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        beauty = Path(tmp) / 'source.pfm'
        filtered = Path(tmp) / 'clean.pfm'
        for number in range(args.from_frame, (args.to_frame or DURATION * args.fps) + 1):
            name = f'{number:04}.png'
            subprocess.run([image_tool, args.frames_dir / name, '-depth', '32',
                            '-endian', 'LSB', beauty], check=True)
            subprocess.run([args.denoiser, '--device', 'cpu', '--ldr', beauty,
                            '--srgb', '--threads', '1', '-q', 'b', '-o', filtered,
                            '-v', '0'], check=True, stdout=subprocess.DEVNULL)
            subprocess.run([image_tool, filtered, '-depth', '8', args.clean_dir / name],
                           check=True)


def render():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--frames-dir', type=Path, required=True)
    parser.add_argument('--model', type=Path, default=DEFAULT_MODEL)
    parser.add_argument('--fps', type=int, default=8)
    parser.add_argument('--width', type=int, default=768)
    parser.add_argument('--height', type=int, default=432)
    parser.add_argument('--samples', type=int, default=5)
    parser.add_argument('--engine', choices=['cycles', 'eevee'], default='cycles')
    parser.add_argument('--from-frame', type=int, default=1)
    parser.add_argument('--to-frame', type=int)
    parser.add_argument('--denoiser', type=Path)
    parser.add_argument('--clean-dir', type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if bool(args.denoiser) != bool(args.clean_dir):
        parser.error('--denoiser and --clean-dir must be provided together.')
    if args.denoiser:
        denoise_frames(args)
        return
    args.frames_dir.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_frame = animate(scene, args)
    if args.engine == 'cycles':
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = args.samples
        scene.cycles.use_denoising = False
        scene.cycles.use_animated_seed = False
        scene.cycles.max_bounces = 5
        scene.cycles.diffuse_bounces = 2
        scene.cycles.glossy_bounces = 3
        scene.cycles.transmission_bounces = 3
        scene.cycles.volume_bounces = 1
        scene.cycles.sample_clamp_indirect = 2.3
    else:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
        scene.eevee.taa_render_samples = args.samples
        scene.eevee.use_raytracing = True
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.render.fps = args.fps
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 12
    scene.render.filepath = str(args.frames_dir.resolve()) + '/'
    scene.render.use_overwrite = False
    scene.view_settings.view_transform = 'AgX'
    scene.frame_start = args.from_frame
    scene.frame_end = args.to_frame or DURATION * args.fps
    scene.frame_set(scene.frame_start)
    configure_frame(scene.frame_start)
    bpy.ops.render.render(animation=True)


if __name__ == '__main__':
    render()
