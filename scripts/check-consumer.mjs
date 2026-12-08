import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

// No workspace paths or dependency overrides: install the same tarball a consumer receives.
const version = process.argv[2];
if (!/^2[12]\.\d+\.\d+$/.test(version ?? '')) throw new Error('Pass an exact Angular 21 or 22 version.');
const zoneVersion = process.argv[3];
if (zoneVersion && !['0.15.1', '0.16.0', '0.16.3'].includes(zoneVersion)) throw new Error('Unsupported Zone.js test version.');
const root = resolve(import.meta.dirname, '..');
const directory = mkdtempSync(join(tmpdir(), `ng-pdf-consumer-${version}-`));
const run = (command, args, cwd = directory) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const packed = JSON.parse(execFileSync('npm', ['pack', './dist/ng-pdf-renderer', '--json', '--pack-destination', directory], {cwd:root, encoding:'utf8'}));
const angular = Object.fromEntries(['common','compiler','core','forms','platform-browser'].map(name => [`@angular/${name}`,version]));
writeFileSync(join(directory, 'package.json'), JSON.stringify({name:'pdf-package-consumer',private:true,scripts:{build:'ng build'},dependencies:{...angular,'ng-pdf-renderer':`file:${join(directory,packed[0].filename)}`,...(zoneVersion ? {'zone.js':zoneVersion} : {}),rxjs:'7.8.2',tslib:'^2.8.1'},devDependencies:{'@angular/cli':version,'@angular/build':version,'@angular/compiler-cli':version,typescript:version.startsWith('21.')?'~5.9.3':'~6.0.3'}},null,2));
writeFileSync(join(directory,'angular.json'),JSON.stringify({version:1,projects:{consumer:{projectType:'application',root:'',sourceRoot:'src',architect:{build:{builder:'@angular/build:application',options:{polyfills:zoneVersion?['zone.js']:[],browser:'src/main.ts',index:'src/index.html',tsConfig:'tsconfig.json',outputPath:'dist',assets:[{glob:'**/*',input:'public'},{glob:'pdf.worker.min.mjs',input:'node_modules/pdfjs-dist/build',output:'assets/pdfjs'}],optimization:true}}}}}},null,2));
writeFileSync(join(directory,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'ES2022',moduleResolution:'bundler',experimentalDecorators:true,strict:true,skipLibCheck:true,lib:['ES2022','DOM']},angularCompilerOptions:{strictTemplates:true},files:['src/main.ts']}));
mkdirSync(join(directory,'src')); mkdirSync(join(directory,'public'));
// Exercise the missing-method path even in browsers whose native Promise already has try.
writeFileSync(join(directory,'src/index.html'),`<html><head><base href="/">${zoneVersion ? '<script>Object.defineProperty(Promise,"try",{value:undefined,configurable:true,writable:true});</script>' : ''}</head><body><app-root></app-root></body></html>`);
const fixture=readFileSync(join(root,'projects/ng-pdf-renderer/src/testing/pdf-fixtures.ts'),'utf8').match(/const plain = '([^']+)'/)[1];
writeFileSync(join(directory,'public/form.pdf'),Buffer.from(fixture,'base64'));
writeFileSync(join(directory,'src/main.ts'),`import {Component${zoneVersion?', provideZoneChangeDetection':''}} from '@angular/core';
import {bootstrapApplication} from '@angular/platform-browser';
import {PdfViewerComponent, provideNgPdfRenderer, type PdfOptions, type PdfSource} from 'ng-pdf-renderer';
@Component({selector:'app-root',imports:[PdfViewerComponent],template:'<h1>Angular ${version}${zoneVersion?` with Zone.js ${zoneVersion}`:' zoneless'} package consumer</h1><h2>Application defaults</h2><ng-pdf-viewer [src]="source" /><h2>Viewer overrides</h2><ng-pdf-viewer [src]="source" [options]="options" />'})
class App {source:PdfSource={url:'form.pdf',withCredentials:false}; options:PdfOptions={renderForms:true,showDownloadButton:true};}
bootstrapApplication(App,{providers:[${zoneVersion?'provideZoneChangeDetection(),':''}provideNgPdfRenderer({workerSrc:new URL('assets/pdfjs/pdf.worker.min.mjs',document.baseURI).href,defaults:{autoFit:false,height:'500px',showControls:true,renderForms:false,showDownloadButton:false,showPrintButton:false}})]});`);
run('npm',['install','--no-audit','--no-fund']);
run('npm',['run','build']);
console.log(`Consumer build passed for Angular ${version}: ${directory}`);
