import {parentPort,workerData} from 'node:worker_threads'
import {workflow} from './workflow.mjs'
import {campaign} from './economy.mjs'
import {minimum} from './minimum.mjs'

const {preset}=workerData
parentPort.postMessage(workerData.minimum?minimum(preset):workflow(preset,false,campaign))
