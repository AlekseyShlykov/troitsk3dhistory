"""Scope clipping must retain crossings, border roads and separate concave runs."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'geospatial'))
from scope import inside, clip_line
square=[[0,0],[10,0],[10,10],[0,10]]
assert inside([0,5],square) and not inside([-.1,5],square)
assert clip_line([[-2,5],[12,5]],square)==[[[0.,5.],[10.,5.]]]
assert clip_line([[-2,0],[12,0]],square)==[[[0.,0.],[10.,0.]]]
concave=[[0,0],[10,0],[10,10],[7,10],[7,3],[3,3],[3,10],[0,10]]
assert clip_line([[-2,5],[12,5]],concave)==[[[0.,5.],[3.,5.]],[[7.,5.],[10.,5.]]]
print('Scope clipping: crossings, edge coincidence, concavity and boundary inclusion passed.')
