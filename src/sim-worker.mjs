import {integrator} from './sim-batch.mjs'

const step=integrator()
self.onmessage=({data})=>self.postMessage(step(data))
