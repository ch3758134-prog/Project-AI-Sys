import type {Item,ItemInput} from './workspace.ts';

/** Local owner operations; shared Issue authority is never changed by this function. */
const allowed:Record<string,readonly string[]>={
    '待开展':['进行中','等待','待审查','待验证','已完成','已取消'],
    '进行中':['待开展','等待','待审查','待验证','已完成','已取消'],
    '等待':['待开展','进行中','待审查','待验证','已完成','已取消'],
    '待审查':['进行中','等待','待验证','已完成','已取消'],
    '待验证':['进行中','等待','待审查','已完成','已取消'],
    '已完成':['进行中'],
    '已取消':['待开展']
};
export function localWorkActions(item:Item):readonly string[]{
    if(item.kind!=='work'||item.sourceKey)return [];
    return allowed[item.status]||[];
}
export function validateLocalWork(input:ItemInput,old?:Item):void{
    if(input.kind!=='work')return;
    if(old?.sourceKey)throw Error('共享工作状态由其权威来源维护');
    const change=!old||old.status!==input.status;
    if(old&&change&&!localWorkActions(old).includes(input.status))throw Error('不允许该状态转换，请先恢复工作');
    if(change&&input.status==='已取消'&&!input.next.trim())throw Error('请记录取消原因');
    if(change&&input.status==='已完成'&&(input.criteria?.trim()||old?.criteria?.trim()||input.milestoneId||old?.milestoneId)&&!input.review?.trim())
        throw Error('请记录实际成果和检查结论');
    if(old?.status==='已完成'&&input.status==='已完成'){
        const changed=old.title.trim()!==input.title.trim()||old.body!==input.body||old.version!==input.version||
            (old.criteria||'')!==(input.criteria||'')||(old.review||'')!==(input.review||'')||
            old.milestoneId!==input.milestoneId||JSON.stringify([...old.links].sort())!==JSON.stringify([...input.links].sort());
        if(changed)throw Error('已完成工作的内容、条件或依据发生变化，请先重新开展');
    }
}
