"""Offline mesh tool. Run with the original CC BY 4.0 Executive Sedan GLB.
Source https://models.vinish.dev/realistic-cars/executive-sedan.glb (Vinish).
Usage: python scripts/prepare-executive.py path/to/executive-sedan.glb
Requires NumPy and SciPy only for authoring, never for the site build.
"""
import hashlib
import json
from pathlib import Path
import struct
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

source = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(source).hexdigest() != 'ebee0b15f33ea53442b8f0b803cceacba636f935bdc89b78220f4d18671b408c':
    raise ValueError('Unexpected topology. Check the original source before splitting panels.')
end = 20 + int.from_bytes(source[12:16], 'little')
model = json.loads(source[20:end])
original = source[end+8:]
views, accessors = model['bufferViews'], model['accessors']
model['bufferViews'], model['accessors'] = [], []
binary = bytearray()


def read(index):
    a = accessors[index]
    view = views[a['bufferView']]
    width = {'SCALAR': 1, 'VEC3': 3, 'VEC2': 2, 'VEC4': 4}[a['type']]
    dtype = np.dtype({5126:'<f4', 5123:'<u2', 5125:'<u4', 5121:'u1'}[a['componentType']])
    return np.ndarray((a['count'], width), dtype=dtype, buffer=original,
                      offset=view.get('byteOffset',0)+a.get('byteOffset',0),
                      strides=(view.get('byteStride', width*dtype.itemsize), dtype.itemsize)).copy()


def append(data):
    binary.extend(bytes(-len(binary) % 4))
    model['bufferViews'].append(dict(buffer=0, byteOffset=len(binary), byteLength=len(data)))
    binary.extend(data)
    return len(model['bufferViews']) - 1


def store(values, indices=False):
    arr = np.asarray(values, dtype='<u2' if indices else '<f4')
    if indices:
        assert np.max(values) < 65535
        arr = arr.reshape(-1, 1)
    entry = dict(bufferView=append(arr.tobytes()), componentType=5123 if indices else 5126,
                 count=len(arr), type=['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][arr.shape[1]])
    if not indices:
        entry.update(min=arr.min(axis=0).tolist(), max=arr.max(axis=0).tolist())
    model['accessors'].append(entry)
    return len(model['accessors'])-1


def components(pos, faces):
    # Match geometric vertices across normal and UV splits without welding them.
    _, ids = np.unique(pos.round(5), axis=0, return_inverse=True)
    tri = ids.flatten()[faces]
    edges = (tri.ravel(), np.roll(tri, 1, axis=1).ravel())
    graph = coo_matrix((np.ones(tri.size), edges), shape=(tri.max()+1,)*2)
    _, groups = connected_components(graph, directed=False)
    labels = groups[tri[:,0]]
    for label in np.unique(labels):
        mask = labels == label
        yield mask, pos[faces[mask]].reshape(-1,3)


def primitive(material, attrs, faces):
    used, compact = np.unique(faces.ravel(), return_inverse=True)
    return dict(material=material, indices=store(compact, True),
                attributes={name: store(values[used]) for name, values in attrs.items()})


def surface(name, color, metal, rough):
    model['materials'].append(dict(name=name, pbrMetallicRoughness=dict(
        baseColorFactor=[*color,1], metallicFactor=metal, roughnessFactor=rough)))
    return len(model['materials'])-1


def extrusions(profiles, material):
    # Chamfered cross sections, swept along each curved spoke or intake vane.
    pos, normals, faces = [], [], []
    for rings in profiles:
        for a,b in zip(rings, rings[1:]):
            for j in range(len(a)):
                k = (j+1) % len(a)
                quad = np.array([a[j], a[k], b[k], b[j]])
                normal = np.cross(quad[1]-quad[0],quad[3]-quad[0])
                normal /= np.linalg.norm(normal)
                if np.dot(normal, quad.mean(0)-(a.mean(0)+b.mean(0))/2) < 0:
                    quad, normal = quad[::-1], -normal
                i = len(pos)
                pos.extend(quad)
                normals.extend([normal]*4)
                faces.extend([[i,i+1,i+2],[i,i+2,i+3]])
    return primitive(material, dict(POSITION=np.array(pos),NORMAL=np.array(normals)),np.array(faces))


def section(center, wide, deep):
    corners = [(1,.65),(.72,1),(-.72,1),(-1,.65),(-1,-.65),(-.72,-1),(.72,-1),(1,-.65)]
    return np.array([center+wide*a+deep*b for a,b in corners])


for image in model['images']:
    view = views[image['bufferView']]
    offset = view['byteOffset']
    image['bufferView'] = append(original[offset:offset+view['byteLength']])

hinge = np.array([0,.981,.945])
for number, mesh in enumerate(model['meshes']):
    result = []
    for piece in mesh['primitives']:
        attrs = {name: read(index) for name,index in piece['attributes'].items()}
        pos = attrs['POSITION']
        faces = read(piece['indices']).reshape(-1,3)
        material = piece['material']
        name = model['materials'][material]['name']
        keep = np.ones(len(faces),bool)
        if number == 0:
            # Shorter rear overhang and lower greenhouse. Preserve the wheel openings.
            high = pos[:,1] > 1.01
            rear = pos[:,2] < -1.91
            pos[high,1] = 1.01+(pos[high,1]-1.01)*.91
            pos[rear,2] = -1.91+(pos[rear,2]+1.91)*.87
            normals = attrs['NORMAL']
            normals[high,1] /= .91
            normals[rear,2] /= .87
            normals /= np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1e-8)
        if name in ('Paint_Blue','Chrome','Alloy'):
            for mask, points in components(pos,faces):
                low, high = points.min(0), points.max(0)
                if name=='Paint_Blue' and low[1]>.73 and low[2]>.8 and high[2]>2.24:
                    assert mask.sum()==1530
                    hood = primitive(material, dict(attrs,POSITION=pos-hinge),faces[mask])
                    keep[mask]=False
                if name=='Chrome' and low[2]>2.26 and low[0]<0<high[0] and high[1]-low[1]<.02:
                    keep[mask]=False
                if name=='Alloy' and mask.sum()==144:
                    keep[mask]=False
        result.append(primitive(material,attrs,faces[keep]))
    mesh['primitives'] = result

model['nodes'].append(dict(name='Hood',mesh=len(model['meshes']),translation=hinge.tolist()))
model['nodes'][0]['children'].append(len(model['nodes'])-1)
model['meshes'].append(dict(name='Hood',primitives=[hood]))
for node in model['nodes'][1:5]:
    node['translation'][1] = .358
    node['translation'][0] *= 1.018
    node['scale'] = [1.04,1.018,1.018]

# A split five-spoke centre with concavity, preserving the source barrel, brake and tyre.
spokes = []
for angle in np.arange(5)*2*np.pi/5:
    for side in [-1,1]:
        rings = []
        for t in np.linspace(0,1,9):
            r = .056+.18*t
            a = angle + side*(.105+.198*t*t)
            center = np.array([.066+.033*np.sin(t*1.94), r*np.sin(a), r*np.cos(a)])
            wide = np.array([0,np.cos(a),-np.sin(a)])*(.015-.004*np.sin(t*np.pi))
            rings.append(section(center,wide,np.array([.013,0,0])))
        spokes.append(rings)
model['meshes'][1]['primitives'].append(extrusions(spokes,surface('Forged', [.24,.25,.27],.78,.31)))

body = model['meshes'][0]['primitives']
vanes = []
for i in range(-10,11):
    rings = []
    for t in np.linspace(0,1,6):
        x = i*(.033+.003*t)
        y = .465+.035*(i/10)**4+t*(.232-.045*(i/10)**4)
        z = 2.341-.24*x*x-.041*t**2
        rings.append(section(np.array([x,y,z]),np.array([.011 if i==0 else .005,0,0]),np.array([0,0,.013])))
    vanes.append(rings)
body.append(extrusions(vanes,surface('Intake', [.048,.054,.067],.65,.26)))

# Three swept fins tie each outer brake duct into the bumper.
fins = []
for side in (-1,1):
    for height in (.31, .344, .378):
        rings = []
        for u in np.linspace(0,1,8):
            center = np.array([side*(.535+.209*u), height+.023*u, 2.262-.05*u-.044*u*u])
            rings.append(section(center,np.array([0,.006,0]),np.array([0,.003,.018])))
        fins.append(rings)
body.append(extrusions(fins,surface('Louvers', [.08,.092,.11],.6,.33)))

# Front splitter returns into the sill just ahead of each front arch.
lip = []
for x in np.linspace(-.84,.84,57):
    t = abs(x)/.84
    z = 2.30-.125*t*t-.199*t**6
    lip.append(section(np.array([x,.195+.012*t**4,z]),np.array([0,.014,0]),np.array([0,0,.054])))
body.append(extrusions([lip],surface('Splitter', [.023,.028,.034],.58,.30)))
model['asset']['extras']['adaptation'] = 'Power Garage: hood pivot, roof, rear overhang, wheels, grille and splitter'
binary.extend(bytes(-len(binary)%4))
model['buffers'] = [dict(byteLength=len(binary))]
meta = json.dumps(model,separators=(',',':')).encode()
meta += b' '*(-len(meta)%4)
dest = Path(__file__).resolve().parents[1]/'public/assets/models/power-executive.glb'
dest.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)
                 +meta+struct.pack('<II',len(binary),0x004e4942)+binary)
print(dest, dest.stat().st_size)
