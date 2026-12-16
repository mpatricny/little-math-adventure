export const artFiles={
 scene:'../hala-B.jpg',people:'../../tezba/a/art/posadka.webp',
 cartBody:'../../koleje/model/vozik.webp',brum:'../../dul/brum-list.webp',
 cog:'../../../../art/layers/cog.webp',back:'../../dul/undoDisk.webp',litBack:'../../dul/undoDiskLit.webp',
 sign:'../../dul/ironSign.webp'
};
for(const name of ['pad','pin','leverArm','upperHook','pulley','tile'])
 artFiles[name]='../../../../pribeh/soucastky/'+name+'.webp';
