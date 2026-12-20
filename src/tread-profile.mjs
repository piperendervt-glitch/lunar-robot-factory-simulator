// Angular dimensions shared by the folded metal tread and its imprint.
import {ROVER} from './power.mjs'
export const teeth=18
export const toothAngle=Math.asin(.009/(ROVER.D/2))
export const halfBlade=.0125
export const sweep=.0875
export const lead=sweep*(ROVER.D/2)
