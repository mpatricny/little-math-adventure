import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusNumber, statusNumberLayout } from '../../src/ui/mathboard/StatusNumberFont.ts';

const root=fileURLToPath(new URL('../../',import.meta.url));
const scratch=mkdtempSync(path.join(tmpdir(),'lma-font-test-'));
const escapeXml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const config=path.join(scratch,'fonts.conf');
writeFileSync(config,`<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd"><fontconfig><dir>${escapeXml(path.join(root,'public/assets/ui/mathboard-v4'))}</dir><cachedir>${escapeXml(scratch)}</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE=config;
test.after(()=>rmSync(scratch,{recursive:true,force:true}));
const {default:sharp}=await import('sharp');
const directory=path.join(root,'public/assets/ui/combat-status-v3');
const font=JSON.parse(readFileSync(path.join(directory,'number-font.json'),'utf8'));
const atlas=path.join(directory,'numbers.webp');
const fontfile=path.join(root,'public/assets/ui/mathboard-v4/Gelasio.ttf');

test('runtime digits reproduce reference zero, two-digit and three-digit buffers in every status size',async()=>{
    for(const size of [22,23,24,30])for(const value of [0,12,123,101]){
        const layout=statusNumberLayout(value,size,font);
        const layers=[];
        for(const p of layout.placements){
            const g=p.glyph;
            layers.push({input:await sharp(atlas).extract({left:g.x,top:g.y,width:g.width,height:g.height}).png().toBuffer(),
                left:p.x+Math.floor(layout.width/2),top:p.y+Math.floor(layout.height/2)});
        }
        const actual=await sharp({create:{width:layout.width,height:layout.height,channels:4,background:'#0000'}})
            .composite(layers).raw().toBuffer({resolveWithObject:true});
        let reference=await sharp({text:{text:`<span foreground="${font.sizes[size].color}">${value}</span>`,
            font:`Gelasio Bold ${size}`,fontfile,rgba:true,dpi:72}}).png().toBuffer();
        const referenceSize=await sharp(reference).metadata();
        // Match the two transparent composites in the atlas + runtime assembly
        // path before comparing the rounded 8-bit colors.
        for(let pass=0;pass<2;pass++)reference=await sharp({create:{width:referenceSize.width,height:referenceSize.height,
            channels:4,background:'#0000'}}).composite([{input:reference,left:0,top:0}]).png().toBuffer();
        const expected=await sharp(reference).ensureAlpha().raw().toBuffer({resolveWithObject:true});
        assert.equal(actual.info.width,expected.info.width,`${size}px ${value}: width`);
        assert.equal(actual.info.height,expected.info.height,`${size}px ${value}: height`);
        let maxColorDelta=0;
        for(let i=0;i<actual.data.length;i+=4){
            assert.equal(actual.data[i+3],expected.data[i+3],`${size}px ${value}: alpha at pixel ${i/4}`);
            for(let channel=0;channel<3;channel++){
                const a=Math.round(actual.data[i+channel]*actual.data[i+3]/255);
                const e=Math.round(expected.data[i+channel]*expected.data[i+3]/255);
                maxColorDelta=Math.max(maxColorDelta,Math.abs(a-e));
            }
        }
        // An additional transparent atlas composite can round a premultiplied
        // color by one 8-bit step. Its glyph coverage must remain exact.
        assert.ok(maxColorDelta<=1,`${size}px ${value}: premultiplied color delta ${maxColorDelta}`);
    }
});

test('glyph atlas bounds and lazy registration preserve native pixels and reuse repeated digits',async()=>{
    const metadata=await sharp(atlas).metadata();
    for(const set of Object.values(font.sizes))for(const g of Object.values(set.glyphs)){
        assert.ok(g.x>=0&&g.y>=0&&g.width>0&&g.height>0);
        assert.ok(g.x+g.width<=metadata.width&&g.y+g.height<=metadata.height);
    }
    const registered=new Map(),images=[];
    const texture={has:key=>registered.has(key),add:(key,source,x,y,w,h)=>registered.set(key,{source,x,y,w,h})};
    const scene={textures:{get:key=>{assert.equal(key,font.texture);return texture;}},add:{
        container:(x,y)=>({x,y,children:[],setName(){return this;},setData(){return this;},add(child){this.children.push(child);return this;}}),
        image:(x,y,key,frame)=>{assert.equal(key,font.texture);assert.ok(registered.has(frame));
            const image={x,y,frame,setOrigin(origin){assert.equal(origin,0);return this;}};images.push(image);return image;},
    }};
    const first=statusNumber(scene,101,640,123,24,font);
    const second=statusNumber(scene,12,640,123,24,font);
    assert.equal(first.children.length,3);assert.equal(second.children.length,2);
    assert.equal(registered.size,3);assert.equal(images.length,5);
    assert.ok(images.every(image=>Number.isInteger(image.x)&&Number.isInteger(image.y)));
});
