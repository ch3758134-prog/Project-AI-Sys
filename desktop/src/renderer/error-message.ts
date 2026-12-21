/** Remove Electron's IPC transport wrapper while preserving the actual failure reason. */
export function errorMessage(error:unknown):string{
    return String(error)
        .replace(/(^|[：:]\s*)Error: Error invoking remote method '[^']+':\s*(?:Error:\s*)?/g,'$1')
        .replace(/^Error:\s*/,'');
}
