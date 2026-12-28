// Porto Lume — authoritative layout, metres. AABBs are centre based.
// Additional keys are for the renderer. Physics reads x,y,z,w,h,d and mat.
export const bounds = { minX:-28, maxX:28, minZ:-32, maxZ:32 };
export const sites = [{name:'A',x:-17,z:-3,r:3.4},{name:'B',x:18,z:-4,r:3.4}];
export const spawns = [1,-1].map(s=>[[0,26],[-1.65,27.2],[1.65,27.2],[-3.1,28.4],[3.1,28.4]].map(([x,z])=>({
    x:x*s, y:0, z:z*s, yaw:s===1?0:Math.PI
})));
export const boxes = [];
export const gates = [];
function solid(kind,x,z,w,d,h,mat='stone',base=0,tint=0) {
    const box = {x, y:base+h/2, z, w,h,d, mat,kind,tint};
    boxes.push(box);
    return box;
}
function house(x,z,w,d,h,tint) { solid('house',x,z,w,d,h,'stone',0,tint); }
function gate(x,z,r,depth,lintel,top,base=0) {
    const n=9;
    gates.push({x,z,r,depth,lintel,top,base});
    solid('arch',x,z,2*r,depth,top-lintel-r,'stone',base+lintel+r);
    for (const s of [-1,1]) for(let i=0;i<n;i++) {
        const u=(i+.5)/n;
        const height=r*(1-Math.sqrt(1-u*u));
        solid('arch',x+s*u*r,z,r/n,depth,height,'stone',base+lintel+r-height);
    }
}
function crate(x,z,n=1,size=1.36,base=0) {
    for (let i=0;i<n;i++) solid('crate',x,z,size,size,size,'wood',base+i*size);
}
function bags(x,z,w,d,base=0) { solid('bags',x,z,w,d,1.14,'sand',base); }
function container(x,z,rot,tint) { solid('container',x,z,rot?2.44:6.05,rot?6.05:2.44,2.57,'metal',0,tint); }
function steps(x,z,w,count,sign) {
    for(let i=0;i<count;i++) solid('stair',x,z+sign*(i+.5)*.34,w,.34,(i+1)*.18);
}

// West town wall, east quay and two courtyards. Openings at the street corners
// let each team choose from three directions immediately after spawning.
for (const [z,d,h,c] of [[-25,14,10,3],[-12.5,11,7,1],[-1,12,11,0],[11,12,8.2,2],[24.5,15,10.1,0]]) {
    house(-30,z,4,d,h,c);
}
solid('quay',28.4,0,.8,66,1.15);
for(const s of [1,-1]) {
    const a=s===1;
    for(const [x,w,h,t] of [[-20,16,7,1],[-6,12,10,0],[6.5,13,7,2],[20.5,15,9.8,4]]) house(x,34*s,w,4,h+(a?0:.4),t);
    house(-20,27*s,13,10,a?8:10,a?2:4);
    house(20.5,27*s,13,10,a?10:7,a?4:1);
    house(-10.5,28.4*s,6,7.2,7.4,a?3:1);
    house(10.75,28.4*s,6.5,7.2,10.6,a?1:0);
    // Paired customs arches, spanning the centre avenue.
    gate(0,16*s,3,2,2.45,6.3);
    solid('pier',-4.8,16*s,3.6,2,6.3);
    solid('pier',4.8,16*s,3.6,2,6.3);
    house(-9.7,14.5*s,6.2,9,a?9.9:7.1,a?1:3);
    house(9.7,14.5*s,6.2,9,a?7.3:10.5,a?4:2);
    // Two urban blocks with narrow cross streets between each frontage.
    house(-9.2,4.8*s,5.8,5.4,a?7:10,a?0:2);
    house(9.4,4.9*s,6.2,5.2,a?10.5:7.4,a?3:1);
    // The central lane is never open from spawn to spawn.
    bags(-5.1*s,11.9*s,2.25,.85);
    crate(5.35*s,14.1*s,2,1.3);
    crate(4.05*s,14.1*s,1,1.3);
    solid('planter',-5.65*s,21*s,1.38,2.8,.83);
    solid('planter',6*s,21*s,1.38,2.8,.83);
    solid('lamp',-12.9,19.3*s,.26,.26,3.85,'metal');
    solid('lamp',27.2,18*s,.28,.28,4,'metal');
}
solid('tower',0,0,5.4,5.4,12.3);
solid('planter',-1.45,3.12,2.45,.84,.75);
solid('planter',1.45,-3.12,2.45,.84,.75);
crate(1.95,6.7,1,1.16);
crate(-1.95,-6.7,1,1.16);

// A — fish market. North ramp and south stairs serve the high gallery. A second
// lower, shaded through route passes under it, between the retaining walls.
solid('terrace',-24,-2,6.9,14,.42,'stone',2.28);
for(const x of [-27.2,-20.9]) for(const z of [-8.55,-2,4.55]) solid('column',x,z,.7,.9,2.28);
steps(-22.25,10.1,3.4,15,-1);
solid('ramp',-22.25,-11.55,3.4,5.1,2.7).ramp='z';
for(const z of [-7.4,1.7]) solid('parapet',-20.84,z,.58,3.2,.99,'stone',2.7);
solid('parapet',-27.2,-2,.5,14,.99,'stone',2.7);
crate(-26.3,-5.5,1,1.4,2.7);
crate(-25.7,2.4,1,1.32);
solid('market',-17.65,14.3,5.8,5.5,4.15,'wood');
house(-24.15,16.55,7.15,5.7,6.9,1);
house(-24.2,-18.2,7.6,5.2,7.2,4);
bags(-17.55,-14.7,3.4,.92);
crate(-13.7,-9.2,2);
crate(-15.1,-9.2,1);
crate(-16.85,-5.7,2,1.3);
crate(-18.15,-5.7,1,1.3);
solid('fountain',-16.5,3,3.3,3.3,.86);
solid('obelisk',-16.5,3,.82,.82,2.84);
bags(-18.55,8.15,2.85,.84);
solid('van',-16.4,-19.1,4.3,1.91,1.92,'metal');

// B — bonded warehouse. Three loading bays, a seaward cut-through, steel
// rafters and generous roof clearance for throwables.
solid('shed',18.75,-3,12.5,14,.36,'metal',5.2);
for (const z of [3.78,-9.78]) {
    for (const x of [14.25,23.25]) solid('warehouse',x,z,3.5,.44,5.2);
    solid('beam',18.75,z,5.5,.44,1.45,'metal',3.75);
}
for (const z of [-8,2]) solid('warehouse',24.78,z,.44,4,5.2);
solid('beam',24.78,-3,.44,6,1.45,'metal',3.75);
for (const z of [-8.8,3]) solid('warehouse',12.72,z,.44,1.5,5.2);
container(22.2,-4.8,true,0);
crate(15.1,-6.6,2,1.48);
crate(15.1,-5.12,1,1.48);
crate(19.9,-1.46,1);
bags(15.3,1,2.9,.88);
container(17.6,10.1,false,1);
container(23.35,14.6,true,0);
crate(19.6,12,2);
solid('van',16,-16.6,4.3,1.91,1.92,'metal');
container(23,-15.4,true,1);
bags(26.65,-5,2.5,.82);
solid('lamp',27.2,6,.28,.28,4,'metal');
solid('lamp',27.2,-10.7,.28,.28,4,'metal');

export const waypoints = [
    [0,19],[0,12],[-3.9,8],[-4.4,0],[-4.4,-8],[0,-12],[0,-19],
    [4.4,-8],[4.4,0],[4.4,8],[-17,-3],[-17,0],[-14,7],[-14,19.9],
    [-17,-11],[-17,-16.5],[18,-4],[18,-12],[18,0],[18,7],[17,19.8],
    [26.4,8],[26.4,0],[-25.1,-4],[-25.1,7]
];

