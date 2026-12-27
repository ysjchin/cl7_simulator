// the two real roads, unpacked once for all the tests that drive on them
import * as M from '../js/data/route9.js'; import * as T from '../js/data/twisk.js'; import * as K from '../js/data/hk.js'; import { route9, twisk } from '../js/world/maps.js';
export const nine = route9(M, K), twist = twisk(T, K), twistBack = twisk(T, K, true);
