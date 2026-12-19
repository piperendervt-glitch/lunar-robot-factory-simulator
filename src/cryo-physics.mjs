export const E_ICE=25e6,E_MELT=5e6
// Solve dM/dt = rate − kM for a uniform incoming stream over the sample.
// expm1 avoids subtracting nearly equal masses at 30 Hz.
export function cryoMass(initial,incoming,dt,dailyLoss){
 const x=dt*Math.log1p(-dailyLoss)/86400
 return x?initial*Math.exp(x)+incoming*Math.expm1(x)/x:initial+incoming
}
