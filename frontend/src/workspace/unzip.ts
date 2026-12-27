const decoder = new TextDecoder("utf-8", {fatal:true})
const limit = 1024 * 1024
function check(ok: unknown, reason = "Invalid or unsupported ZIP archive"): asserts ok {
  if (!ok) throw Error(reason)
}
function checksum(bytes: Uint8Array) {
  let n = -1
  for (const byte of bytes) {
    n ^= byte
    for (let k=0;k<8;k++) n = (n >>> 1) ^ (n&1 ? 0xedb88320 : 0)
  }
  return ~n >>> 0
}

async function inflate(file: Blob, expected:number) {
  const reader = file.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader()
  const bytes = new Uint8Array(expected)
  let offset=0
  try {
    while (true) {
      const {value,done}=await reader.read()
      if (done) break
      check(offset+value.length <= expected, "ZIP entry exceeds declared size")
      bytes.set(value,offset)
      offset += value.length
    }
    check(offset===expected)
    return bytes
  } finally { await reader.cancel() }
}

/** Extract UTF-8 source and data. No disk paths or application code are executed. */
export async function unzip(file: File): Promise<Record<string,string>> {
  check(file.size<=8*limit,"ZIP must be under 8 MiB")
  const raw=await file.arrayBuffer()
  const view=new DataView(raw)
  const u16=(i:number)=>view.getUint16(i,true), u32=(i:number)=>view.getUint32(i,true)
  let end=file.size-22
  while(end>=Math.max(0,file.size-65557) && (u32(end)!==0x06054b50 || end+22+u16(end+20)!==file.size)) end--
  check(end>=Math.max(0,file.size-65557) && u32(end+4)===0)
  const count=u16(end+10)
  let offset=u32(end+16),total=0
  check(count<=512 && offset+u32(end+12)===end)
  const entries = new Map<string,string>()
  for (let i=0;i<count;i++) {
    const c=offset
    check(u32(c)===0x02014b50)
    const flags=u16(c+8),method=u16(c+10),packed=u32(c+20),size=u32(c+24),nameLen=u16(c+28),local=u32(c+42)
    offset+=46+nameLen+u16(c+30)+u16(c+32)
    check(offset<=end && nameLen<=512 && !(flags&1) && (u32(c+38)>>>28)!==10)
    const name=decoder.decode(new Uint8Array(raw,c+46,nameLen))
    const parts=name.replace(/\/$/,"").split("/")
    check(!/[\\:\x00-\x1f]/.test(name) && parts.every(p=>p && !["..",".","__proto__","constructor","prototype"].includes(p)), "Unsafe ZIP path")
    if(name.endsWith("/") || parts.some(p=>["__pycache__",".venv",".git","__MACOSX",".DS_Store"].includes(p))) continue
    if(!/\.(py|csv|json|toml|txt|md|ini|yaml|yml|tsv|log)$/i.test(name))continue
    check(!entries.has(name),"Duplicate ZIP path")
    total+=size
    check(total<=limit && entries.size<100,"Project exceeds 1 MiB or 100 files")
    check(u32(local)===0x04034b50 && u16(local+8)===method && u16(local+26)===nameLen)
    check(decoder.decode(new Uint8Array(raw,local+30,nameLen))===name)
    const start=local+30+nameLen+u16(local+28)
    check(start+packed<=u32(end+16) && (method===8 || (method===0 && size===packed)))
    const bytes=method===8 ? await inflate(file.slice(start,start+packed),size) : new Uint8Array(raw,start,packed)
    check(checksum(bytes)===u32(c+16),"Damaged ZIP entry")
    entries.set(name,decoder.decode(bytes))
  }
  check(offset===end)
  const names=[...entries.keys()]
  check(names.some(n=>n.endsWith(".py")),"No Python files found")
  const prefix=names[0].split("/")[0]+"/"
  const strip=names.every(n=>n.startsWith(prefix)) ? prefix.length : 0
  const files=Object.fromEntries([...entries].map(([key,v])=>[key.slice(strip),v]))
  if(!Object.hasOwn(files,"main.py")) {
    check(entries.size<100,"Leave room for an entry point or include main.py")
    const imports=Object.keys(files).filter(n=>n.endsWith(".py") && !/(^|\/)(tests?\/|test_|__init__\.py)/.test(n))
      .map(n=>n.slice(0,-3).replaceAll("/",".")).filter(n=>n.split(".").every(p=>/^[a-zA-Z_]\w*$/.test(p) && !/^(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)$/.test(p)))
    files["main.py"] = imports.map(n=>"import "+n).join("\n")+"\n\n# Call your project functions here.\n"
  }
  return files
}
