import {defineConfig,mergeConfig} from 'vitest/config';
import appConfig from './vite.config';

export default defineConfig(async env=>mergeConfig(
 await (typeof appConfig==='function'?appConfig(env):appConfig),
 // Geometry correctness tests construct real city fragments and compare full
 // reference oracles. Their wall time depends on CPU/memory contention; FPS is
 // measured separately in native-browser QA. Keep explicit test limits intact.
 {test:{testTimeout:15000}}
));
