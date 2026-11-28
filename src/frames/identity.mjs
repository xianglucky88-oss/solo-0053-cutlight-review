// 辨认一次选片的实际片源：同名文件也可能内容不同，
// 因此身份由名称、大小与最后修改时间共同决定；内置演示使用固定演示身份。
export function fileIdentity(file) {
  return {kind:'file', name:file.name, size:file.size, modified:file.lastModified};
}

export function demoIdentity() {
  return {kind:'demo', name:'四色光感 · 内置演示', size:null, modified:null};
}

export function identityKey(identity) {
  return `${identity.kind}\u0000${identity.name}\u0000${identity.size}\u0000${identity.modified}`;
}

export function sameIdentity(a, b) {
  return Boolean(a && b) && identityKey(a) === identityKey(b);
}
