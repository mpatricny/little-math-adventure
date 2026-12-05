import type Phaser from 'phaser';

export interface StatusNumberGlyph {
    x:number; y:number; width:number; height:number;
    xOffset:number; yOffset:number; advance:number;
    /** Inclusive alpha bounds inside the atlas frame, if it includes padding. */
    ink?:{left:number;right:number;top:number;bottom:number};
}
export interface StatusNumberSize {
    glyphs:Record<string,StatusNumberGlyph>;
    kerning?:Record<string,number>;
}
export interface StatusNumberAtlas {
    texture:string;
    sizes:Record<string,StatusNumberSize>;
}

/** Native-pixel layout of independently rasterized digits; no complete number is baked. */
export function statusNumberLayout(value:number,size:number,font:StatusNumberAtlas) {
    const glyphSet=font.sizes[String(size)];
    if(!glyphSet)throw new Error(`Missing status number size: ${size}`);
    const digits=String(value),placements:{digit:string;glyph:StatusNumberGlyph;x:number;y:number}[]=[];
    let pen=0,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<digits.length;i++){
        const digit=digits[i],glyph=glyphSet.glyphs[digit];
        if(!glyph)throw new Error(`Unsupported status number: ${digits}`);
        if(i)pen+=glyphSet.kerning?.[digits[i-1]+digit]??0;
        const x=pen+glyph.xOffset,y=glyph.yOffset;
        const ink=glyph.ink??{left:0,right:glyph.width-1,top:0,bottom:glyph.height-1};
        left=Math.min(left,x+ink.left);right=Math.max(right,x+ink.right);
        top=Math.min(top,y+ink.top);bottom=Math.max(bottom,y+ink.bottom);
        placements.push({digit,glyph,x,y});pen+=glyph.advance;
    }
    const width=right-left+1,height=bottom-top+1;
    // Sharp's approved composites center the tight buffer and round its top-left.
    // Keep the same half-pixel convention for odd-sized digit buffers.
    const offsetX=Math.round(-width/2)-left,offsetY=Math.round(-height/2)-top;
    return {width,height,placements:placements.map(p=>({...p,x:p.x+offsetX,y:p.y+offsetY}))};
}

export function statusNumber(scene:Phaser.Scene,value:number,x:number,y:number,size:number,font:StatusNumberAtlas){
    const layout=statusNumberLayout(value,size,font),texture=scene.textures.get(font.texture);
    const root=scene.add.container(x,y).setName('status-number').setData('value',value).setData('size',size);
    for(const p of layout.placements){
        const frame=`status-number-${size}-${p.digit}`,g=p.glyph;
        if(!texture.has(frame))texture.add(frame,0,g.x,g.y,g.width,g.height);
        root.add(scene.add.image(p.x,p.y,font.texture,frame).setOrigin(0));
    }
    return root;
}
