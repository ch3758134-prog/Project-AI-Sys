import type {ComponentProps} from 'react';
import type Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
type Options=ComponentProps<typeof Markdown>;
export const remarkPlugins:Options['remarkPlugins']=[remarkGfm,remarkMath];
export const rehypePlugins:Options['rehypePlugins']=[[rehypeKatex,{trust:false,maxExpand:1000,maxSize:20}],[rehypeHighlight,{detect:false,plainText:['mermaid','math']}]];
