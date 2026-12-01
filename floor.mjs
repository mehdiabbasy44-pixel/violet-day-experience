import * as Three from 'three';
import {makeFloorGuide as createGuide} from './floor-guide.mjs';

export const makeFloorGuide = radius => createGuide(radius,Three);
