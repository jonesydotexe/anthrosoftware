// Parse static imports and re-exports without linking or executing site code.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';

const name = process.argv[2];
const mod = new SourceTextModule(readFileSync(0, 'utf8'), {identifier: name});
const imports = mod.moduleRequests?.map(request => request.specifier) ?? mod.dependencySpecifiers;
console.log(JSON.stringify(imports));
