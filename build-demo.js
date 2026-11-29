import {mkdirSync,writeFileSync} from 'node:fs';
import {portableHtml} from './export-html.js';
mkdirSync('demo',{recursive:true});
const html=portableHtml().replace(/<a href="http:\/\/127\.0\.0\.1:4174\/"[^>]*>Open connected counter for live speech<\/a>/,'');
writeFileSync('demo/index.html',html);
