// Retain legacy writer fault tests in the simulated Node DOM.
import {saveKey,openWriter} from './legacy-writer.mjs';
globalThis.thinkNodeFixture=()=>({
 load:async()=>({raw:localStorage.getItem(saveKey)}),
 commit:openWriter()
});
