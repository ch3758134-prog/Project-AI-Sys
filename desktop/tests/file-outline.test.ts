import test from 'node:test';
import assert from 'node:assert/strict';
import {cOutline} from '../src/shared/file-outline.ts';
test('C candidates ignore comments, literals, prototypes and nested call expressions',()=>{
 const s=['#include "gpio.h"','#define VALUE(x) (x) \\','  + 2','/* void Fake(void) {} */','void Prototype(void);','static void','Gpio_Init(void)','{','  const char* x = "}";','  if (1) { Call(); }','}','int Gpio_Read(int pin) { return pin; }'].join('\n');
 assert.deepEqual(cOutline(s).symbols,[{name:'gpio.h',kind:'头文件',line:1},{name:'VALUE',kind:'宏',line:2},{name:'Gpio_Init',kind:'函数候选',line:7},{name:'Gpio_Read',kind:'函数候选',line:12}]);
});
test('C candidates preserve physical lines and do not treat struct or initializer as function',()=>{
 const s='typedef struct { int a; } Thing;\r\nstatic int a[] = {1,2};\r\nint f(int x){return x;}\r\nint g(void){return 1;}';
 assert.deepEqual(cOutline(s).symbols.map(s=>[s.name,s.line]),[['f',3],['g',4]]);
 assert.equal(cOutline(s,1).limited,true);
});
