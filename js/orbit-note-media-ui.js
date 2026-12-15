function createOrbitNoteMediaUI({dialog,active,changed,client}) {
    const media = OrbitNoteMedia;
    const empty = '<span class="note-media-wait" role="status">Loading attachment…</span>';
    const labels = {photo:'Photo', voice:'Voice recording', drawing:'Drawing', sticker:'Sticker', gif:'GIF'};
    const values = new WeakMap();
    let observer;
    const report = error => showToast(error?.message || 'Notes could not load this attachment.','error');

    function unload(wrapper) {
        const state = values.get(wrapper);
        if (!state) return;
        state.generation++;
        if (state.url) URL.revokeObjectURL(state.url);
        if (state.url || state.loading) wrapper.innerHTML = empty;
        state.url = null;
        state.loading = false;
    }
    function clear(root) {
        if (!root) return;
        for (const wrapper of root.querySelectorAll('.note-media-view')) {
            observer?.unobserve(wrapper);
            unload(wrapper);
            values.delete(wrapper);
        }
    }
    async function mount(wrapper) {
        const state = values.get(wrapper);
        if (!state || state.url || state.loading) return;
        state.loading = true;
        const generation = ++state.generation;
        const {owner,asset,locked} = state;
        try {
            const blob = await media.read(owner,asset,client,locked);
            if (!wrapper.isConnected || state.generation !== generation) return;
            const node = document.createElement(asset.kind === 'voice' ? 'audio' : 'img');
            const url = URL.createObjectURL(blob);
            state.url = url;
            node.src = url;
            if (asset.kind === 'voice') {
                node.controls = true;
                node.preload = 'metadata';
                node.setAttribute('aria-label',labels[asset.kind]);
            } else {
                node.alt = labels[asset.kind];
                node.decoding = 'async';
                if (asset.kind === 'photo' || asset.kind === 'drawing') {
                    node.tabIndex = 0; node.setAttribute('role','button'); node.setAttribute('aria-label','Open ' + labels[asset.kind].toLowerCase());
                    const open = event => {
                        event.stopPropagation();
                        const sheet = dialog(labels[asset.kind],'<div class="note-image-tools"><button type="button" data-zoom-out aria-label="Zoom out">−</button><button type="button" data-zoom-reset>Fit</button><button type="button" data-zoom-in aria-label="Zoom in">+</button></div><div class="note-image-viewer"><img alt=""></div>');
                        const image = sheet.querySelector('img'); image.src = state.url; image.alt = labels[asset.kind];
                        // Keep a separate URL alive while the viewer is open.
                        const viewerUrl = URL.createObjectURL(blob); image.src = viewerUrl;
                        let zoom=1;const applyZoom=()=>{image.style.transform='scale('+zoom+')';image.style.transformOrigin='center';sheet.querySelector('[data-zoom-reset]').textContent=Math.round(zoom*100)+'%';};
                        sheet.querySelector('[data-zoom-in]').onclick=()=>{zoom=Math.min(4,Math.round((zoom+.25)*100)/100);applyZoom();};
                        sheet.querySelector('[data-zoom-out]').onclick=()=>{zoom=Math.max(.5,Math.round((zoom-.25)*100)/100);applyZoom();};
                        sheet.querySelector('[data-zoom-reset]').onclick=()=>{zoom=1;applyZoom();};
                        sheet.querySelector('.note-image-viewer').addEventListener('wheel',event=>{if(!event.ctrlKey)return;event.preventDefault();zoom=Math.max(.5,Math.min(4,zoom+(event.deltaY<0?.25:-.25)));applyZoom();},{passive:false});
                        sheet.addEventListener('close',()=>URL.revokeObjectURL(viewerUrl),{once:true});
                    };
                    node.onclick = open; node.onkeydown = event => {if(event.key === 'Enter' || event.key === ' '){event.preventDefault();open(event);}};
                }
            }
            wrapper.replaceChildren(node);
        } catch (_) {
            if (!wrapper.isConnected || state.generation !== generation) return;
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = 'Retry attachment';
            retry.onclick = () => {wrapper.innerHTML = empty; void mount(wrapper);};
            wrapper.replaceChildren(retry);
        } finally {
            if (state.generation === generation) state.loading = false;
        }
    }
    function register(wrapper,owner,asset,locked) {
        if (!wrapper || !asset) return;
        wrapper.classList.add('note-media-view','note-media-' + asset.kind);
        wrapper.innerHTML = empty;
        values.set(wrapper,{owner,asset,locked,generation:0,loading:false,url:null});
        if (typeof IntersectionObserver === 'undefined') void mount(wrapper);
        else {
            observer ||= new IntersectionObserver(entries => {
                for (const {target,isIntersecting} of entries) {
                    if (isIntersecting) void mount(target);
                    else if (['gif','sticker'].includes(values.get(target)?.asset.kind)) unload(target);
                }
            },{rootMargin:'100px'});
            observer.observe(wrapper);
        }
    }
    function render(current,root) {
        clear(root);
        root.replaceChildren();
        for (const asset of media.assetList(current.values)) {
            const figure = document.createElement('figure');
            const preview = document.createElement('div');
            const controls = document.createElement('figcaption');
            figure.append(preview,controls);
            root.append(figure);
            register(preview,current.owner,asset,current.lock);
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.textContent = 'Remove';
            remove.setAttribute('aria-label','Remove ' + labels[asset.kind].toLowerCase());
            remove.onclick = () => {
                if (!active(current)) return;
                current.values.attachments = media.assetList(current.values).filter(value => value.id !== asset.id);
                changed(current);
            };
            if (asset.kind === 'photo' || asset.kind === 'drawing') {
                const scan = document.createElement('button');
                scan.type = 'button';
                scan.textContent = 'Extract text';
                scan.onclick = async () => {
                    scan.disabled = true;
                    try {
                        const blob = await media.read(current.owner,asset,client,current.lock);
                        const text = await media.recognize(blob,update => {
                            if (update.status === 'recognizing text') scan.textContent = Math.round(update.progress * 100) + '%';
                        });
                        if (!active(current)) return;
                        if (!text) {showToast('No English text was found.','info');return;}
                        const input = document.getElementById('note-body-inp');
                        const next = [input.value.trimEnd(),text].filter(Boolean).join('\n\n');
                        if (next.length > input.maxLength) throw Error('The extracted text would exceed the note limit.');
                        input.value = next;
                        input.dispatchEvent(new Event('input'));
                        showToast('Extracted text added to the note.','success');
                    } catch (error) {if (active(current)) report(error);}
                    finally {scan.disabled = false;scan.textContent = 'Extract text';}
                };
                controls.append(scan);
                const edit=document.createElement('button');edit.type='button';edit.textContent='Edit photo';edit.onclick=async()=>{edit.disabled=true;try{const blob=await media.read(current.owner,asset,client,current.lock);await editPhoto(current,blob,async output=>{const replacement=await media.add(current.owner,asset.kind,output,current.lock);if(!active(current))return;current.values.attachments=media.assetList(current.values).map(item=>item.id===asset.id?replacement:item);changed(current);});}catch(error){report(error);}finally{edit.disabled=false;}};controls.append(edit);
            }
            controls.append(remove);
        }
    }
    async function attach(current,kind,blob) {
        if (!active(current)) return false;
        if (media.assetList(current.values).length >= 10) throw Error('A note can hold up to 10 attachments.');
        const asset = await media.add(current.owner,kind,blob,current.lock);
        if (!active(current)) return false;
        if (media.assetList(current.values).length >= 10) throw Error('A note can hold up to 10 attachments.');
        current.values.attachments = [...media.assetList(current.values),asset];
        changed(current);
        return true;
    }
    async function editPhoto(current,blob,commit){
        const source=URL.createObjectURL(blob);let bitmap;try{bitmap=await createImageBitmap(blob);}catch(_){const image=new Image();image.src=source;try{await image.decode();}catch(error){URL.revokeObjectURL(source);throw error;}bitmap=image;bitmap.close=()=>{};}URL.revokeObjectURL(source);if(!active(current)){bitmap.close();return;}
        const sheet=dialog('Edit photo','<canvas data-photo-canvas aria-label="Photo preview"></canvas><div class="notes-sheet-actions"><button type="button" data-rotate>Rotate</button><button type="button" data-crop>Square crop</button><button type="button" data-reset>Reset</button><button type="button" data-apply>Use photo</button></div><p role="status" data-status></p>');
        const canvas=sheet.querySelector('canvas');canvas.style.cssText='max-width:100%;max-height:65vh;object-fit:contain;display:block;margin:auto';
        const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
        const reset=()=>{canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);};reset();
        const snapshot=()=>{const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);return copy;};
        sheet.querySelector('[data-rotate]').onclick=()=>{const copy=snapshot();canvas.width=copy.height;canvas.height=copy.width;const ctx=canvas.getContext('2d');ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(Math.PI/2);ctx.drawImage(copy,-copy.width/2,-copy.height/2);};
        sheet.querySelector('[data-crop]').onclick=()=>{const copy=snapshot(),size=Math.min(copy.width,copy.height);canvas.width=canvas.height=size;canvas.getContext('2d').drawImage(copy,(copy.width-size)/2,(copy.height-size)/2,size,size,0,0,size,size);};
        sheet.querySelector('[data-reset]').onclick=reset;
        sheet.querySelector('[data-apply]').onclick=async()=>{const controls=[...sheet.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);try{const output=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!output)throw Error('Photo could not be prepared.');if(!active(current))return;await commit(output);sheet.close();}catch(error){sheet.querySelector('[data-status]').textContent=error.message;}finally{controls.forEach(b=>b.disabled=false);}};
        sheet.addEventListener('close',()=>bitmap.close(),{once:true});
    }
    function uploadInput(sheet,current,kind) {
        const input = sheet.querySelector('input[type=file]');
        input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;
            input.disabled = true;
            try {if(kind==='photo'){await editPhoto(current,file,async output=>{if(await attach(current,kind,output)&&sheet.open)sheet.close();});}else if (await attach(current,kind,file) && sheet.open) sheet.close();}
            catch (error) {report(error);input.value = '';}
            finally {input.disabled = false;}
        };
    }
    const pickFile = (current,kind,accept,title) => {
        const sheet = dialog(title,'<label class="notes-file">Choose a file<input type="file" aria-label="Choose a file" accept="' + accept + '"></label>');
        uploadInput(sheet,current,kind);
    };
    function record(current) {
        const sheet = dialog('Voice note','<div class="notes-sheet-fields"><p role="status" data-recording-time>Ready to record</p><button type="button" data-record>Record</button><button type="button" data-record-stop disabled>Add recording</button></div>');
        const status = sheet.querySelector('[data-recording-time]');
        const start = sheet.querySelector('[data-record]');
        const stop = sheet.querySelector('[data-record-stop]');
        let stream, recorder, timer, keep = false;
        const release = () => {
            clearInterval(timer);
            stream?.getTracks().forEach(track => track.stop());
        };
        sheet.addEventListener('close',() => {
            if (recorder?.state === 'recording') recorder.stop();
            release();
        },{once:true});
        stop.onclick = () => {
            if (recorder?.state === 'recording') {keep = true;stop.disabled = true;recorder.stop();}
        };
        start.onclick = async () => {
            start.disabled = true;
            try {
                if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) throw Error('Voice recording is unavailable on this device.');
                const format = ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
                if (!format) throw Error('This device has no supported audio format.');
                stream = await navigator.mediaDevices.getUserMedia({audio:true});
                if (!sheet.open || !active(current)) {release();return;}
                recorder = new MediaRecorder(stream,{mimeType:format,audioBitsPerSecond:64000});
                const chunks = [];
                recorder.ondataavailable = event => {if (event.data.size) chunks.push(event.data);};
                recorder.onerror = () => {release();start.disabled = false;report(Error('Recording stopped unexpectedly.'));};
                recorder.onstop = async () => {
                    release();
                    if (!keep || !active(current)) return;
                    try {if (await attach(current,'voice',new Blob(chunks,{type:recorder.mimeType || format}))) sheet.close();}
                    catch (error) {report(error);start.disabled = false;keep = false;}
                };
                recorder.start(1000);
                const started = Date.now();
                stop.disabled = false;
                status.textContent = 'Recording · 0 s';
                timer = setInterval(() => {
                    const seconds = Math.floor((Date.now() - started) / 1000);
                    status.textContent = 'Recording · ' + seconds + ' s';
                    if (seconds >= 120) stop.click();
                },1000);
            } catch (error) {
                release();start.disabled = false;
                report(error.name === 'NotAllowedError' ? Error('Allow microphone access to record audio.') : error);
            }
        };
    }
    function drawing(current) {
        const tools={Pen:'pen',Marker:'highlighter',Eraser:'eraser',Line:'minus',Arrow:'arrow-right',Box:'square',Oval:'circle',Text:'font'};
        const sheet=dialog('Draw','<div class="ink-tools">'+Object.entries(tools).map(([name,icon])=>
            '<button type="button" data-ink="'+name+'"><i class="fa-solid fa-'+icon+'" aria-hidden="true"></i>'+name+'</button>').join('')+
            '</div><canvas class="notes-drawing" width="1440" height="1080" aria-label="Drawing canvas"></canvas>'+
            '<div class="ink-colors"><input type="color" aria-label="Custom ink" value="#242b46">'+
            ['242b46','ffffff','ffbb19','f75464','904bff','2969ee','00a982'].map(c=>'<button aria-label="Ink #'+c+'" data-color="#'+c+'" style="--ink:#'+c+'"></button>').join('')+'</div>'+
            '<div class="ink-settings"><label>Size <input type="range" min="1" max="60" value="5"></label><label>Opacity <input type="range" min="5" max="100" value="100"></label>'+
            '<label>Smoothing <input data-smooth type="range" min="0" max="95" value="55"></label><label>Paper <select><option>White</option><option>Dark</option><option>Dots</option><option>Grid</option><option>Transparent</option></select></label></div>'+
            '<div class="ink-actions"><button data-undo>Undo</button><button data-redo>Redo</button><button data-clear-drawing>Clear</button><button class="notes-accent" data-add-drawing>Add drawing</button></div>');
        sheet.classList.add('ink-studio');
        const q=sel=>sheet.querySelector(sel),canvas=q('canvas'),ctx=canvas.getContext('2d');
        const layer=document.createElement('canvas'),ink=layer.getContext('2d');
        const w=layer.width=canvas.width,h=layer.height=canvas.height;
        const [size,opacity]=sheet.querySelectorAll('input[type=range]'),color=q('input'),save=q('[data-add-drawing]');
        let tool='Pen',pointer=null,stroke=null,frame=0,busy=false;
        const past=[],future=[];
        function select(name){
            tool=name;
            sheet.querySelectorAll('[data-ink]').forEach(b=>b.setAttribute('aria-pressed',String(name===b.dataset.ink)));
        }
        select(tool);
        sheet.querySelectorAll('[data-ink]').forEach(b=>b.onclick=()=>select(b.dataset.ink));
        sheet.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{color.value=b.dataset.color;if(tool==='Eraser')select('Pen');});
        const paperLayer=document.createElement('canvas');
        paperLayer.width=w;paperLayer.height=h;
        const paperCtx=paperLayer.getContext('2d');
        let lastPaper;
        function paint(c,s){
            if(s.clear){c.clearRect(0,0,w,h);return;}
            const p=s.points,[x,y]=p[0],[a,b]=p.at(-1),dx=a-x,dy=b-y;
            c.save();c.lineCap=c.lineJoin='round';c.lineWidth=s.width;
            c.strokeStyle=c.fillStyle=s.color;c.globalAlpha=s.alpha;
            if(s.tool==='Eraser')c.globalCompositeOperation='destination-out';
            c.beginPath();
            if(s.path){c.stroke(s.path);c.restore();return;}
            if(s.tool==='Box')c.rect(x,y,dx,dy);
            else if(s.tool==='Oval')c.ellipse(x+dx/2,y+dy/2,Math.abs(dx)/2,Math.abs(dy)/2,0,0,Math.PI*2);
            else if(s.tool==='Text'){c.font='600 '+(32+s.width*2)+'px sans-serif';c.fillText(s.text,x,y,w-x);}
            else if(s.tool==='Line'||s.tool==='Arrow'){
                c.moveTo(x,y);c.lineTo(a,b);
                if(s.tool==='Arrow')for(const angle of [-.55,.55]){
                    const t=Math.atan2(dy,dx)+angle,length=30+s.width;
                    c.moveTo(a,b);c.lineTo(a-length*Math.cos(t),b-length*Math.sin(t));
                }
            }else{
                c.moveTo(x,y);
                for(let i=1;i<p.length-1;i++){
                    const [u,v]=p[i],[m,n]=p[i+1];c.quadraticCurveTo(u,v,(u+m)/2,(v+n)/2);
                }
                c.lineTo(a+.01,b);
            }
            c.stroke();c.restore();
        }
        function show(){
            if(frame)cancelAnimationFrame(frame);frame=0;ctx.clearRect(0,0,w,h);ctx.drawImage(layer,0,0);
            if(stroke)paint(ctx,stroke);
            const paper=q('select').value;
            if(lastPaper!==paper){
                lastPaper=paper;paperCtx.clearRect(0,0,w,h);
                paperCtx.save();paperCtx.globalCompositeOperation='destination-over';
                if(paper==='Dots'||paper==='Grid'){
                    paperCtx.fillStyle='#c2cce0';
                    for(let i=0;i<w;i+=48){
                        if(paper==='Dots')for(let j=0;j<h;j+=48)paperCtx.fillRect(i,j,5,5);
                        else{paperCtx.fillRect(i,0,2,h);paperCtx.fillRect(0,i,w,2);}
                    }
                }
                if(paper!=='Transparent'){paperCtx.fillStyle=paper==='Dark'?'#152135':'#fff';paperCtx.fillRect(0,0,w,h);}
                paperCtx.restore();

            }
            ctx.save();ctx.globalCompositeOperation='destination-over';ctx.drawImage(paperLayer,0,0);ctx.restore();
            q('[data-undo]').disabled=!past.length;q('[data-redo]').disabled=!future.length;
            save.disabled=busy||!past.length||!!past.at(-1).clear;
        }
        function replay(){ink.clearRect(0,0,w,h);past.forEach(s=>paint(ink,s));show();}
        function commit(s){past.push(s);future.length=0;paint(ink,s);show();}
        q('[data-undo]').onclick=()=>{if(past.length){future.push(past.pop());replay();}};
        q('[data-redo]').onclick=()=>{if(future.length){past.push(future.pop());replay();}};
        q('[data-clear-drawing]').onclick=()=>commit({clear:true});
        q('select').onchange=()=>{color.value=q('select').value==='Dark'?'#ffffff':'#242b46';show();};
        function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height];}
        canvas.onpointerdown=e=>{
            if(pointer!==null||busy)return;
            const s={tool,points:[point(e)],color:color.value,width:+size.value*(tool==='Marker'?6:tool==='Eraser'?5:2),alpha:+opacity.value/100*(tool==='Marker'?.35:1)};
            if(tool==='Text'){s.text=prompt('Text to place');if(s.text)commit(s);return;}
            if(['Pen','Marker','Eraser'].includes(tool)){
                s.path=new Path2D();s.path.moveTo(...s.points[0]);
                s.smoothing=+q('[data-smooth]').value/100;
            }
            pointer=e.pointerId;canvas.setPointerCapture(pointer);stroke=s;show();
        };
        canvas.onpointermove=e=>{
            if(pointer!==e.pointerId)return;
            const events=e.getCoalescedEvents?.();
            for(const sample of events?.length?events:[e]){
                const [x,y]=point(sample),p=stroke.points,[u,v]=p.at(-1);
                if(!stroke.path){p[1]=[x,y];continue;}
                const distance=Math.hypot(x-u,y-v);
                if(distance<.45)continue;
                const factor=1-stroke.smoothing/(1+distance/24);
                const a=u+(x-u)*factor,b=v+(y-v)*factor;
                stroke.path.quadraticCurveTo(u,v,(u+a)/2,(v+b)/2);
                p[1]=[a,b];
            }
            if(!frame)frame=requestAnimationFrame(show);
        };
        canvas.onpointerup=e=>{
            if(pointer!==e.pointerId)return;
            if(stroke.path){
                const [x,y]=point(e);
                if(stroke.points.length===1)stroke.path.lineTo(x+.1,y);
                else stroke.path.quadraticCurveTo(...stroke.points.at(-1),x+.01,y);
            }
            stroke.points.push(point(e));const done=stroke;stroke=null;pointer=null;commit(done);
        };
        canvas.onpointercancel=e=>{if(pointer===e.pointerId){pointer=null;stroke=null;show();}};
        show();
        save.onclick=()=>{
            busy=true;show();
            canvas.toBlob(async blob=>{
                try{if(!blob)throw Error('Could not prepare drawing');if(active(current)&&await attach(current,'drawing',blob))sheet.close();}
                catch(error){report(error);}
                finally{busy=false;show();}
            },'image/png');
        };
    }
    function picker(current) {
        const sheet = dialog('Stickers and GIFs','<div class="notes-sheet-fields"><div class="notes-filters"><button type="button" data-asset-kind="sticker" aria-pressed="true">Stickers</button><button type="button" data-asset-kind="gif" aria-pressed="false">GIFs</button></div><div class="notes-art-picker"></div><label class="notes-file">Choose a file<input type="file" aria-label="Choose a sticker file" accept="image/webp,image/png"></label></div>');
        const grid = sheet.querySelector('.notes-art-picker');
        const tabs = [...sheet.querySelectorAll('[data-asset-kind]')];
        const file = sheet.querySelector('input');
        let selection = 'sticker';
        const show = async () => {
            const kind = selection;
            file.accept = kind === 'gif' ? 'image/gif,image/webp' : 'image/webp,image/png';
            uploadInput(sheet,current,kind);
            try {
                const loops = await fetch('assets/picker/loops.json').then(result => result.json());
                if (kind !== selection || !sheet.open) return;
                grid.replaceChildren();
                for (const {id,title} of loops) {
                    if (!/^[a-z]+$/.test(id)) continue;
                    const button = document.createElement('button'), image = document.createElement('img');
                    const path = 'assets/picker/' + id;
                    image.alt = title;
                    image.src = path + '.webp';
                    button.type = 'button';button.append(image);
                    button.onclick = async () => {
                        button.disabled = true;
                        try {
                            const response = await fetch(path + (kind === 'gif' ? '.gif' : '.webp'));
                            if (!response.ok) throw Error('The selected animation could not load.');
                            const blob = await response.blob();
                            if (sheet.open && await attach(current,kind,blob)) sheet.close();
                        } catch (error) {report(error);}
                        finally {button.disabled = false;}
                    };
                    grid.append(button);
                }
            } catch (_) {grid.textContent = 'Orbit media could not load. You can choose a file.';}
        };
        tabs.forEach(tab => tab.onclick = () => {
            selection = tab.dataset.assetKind;
            for (const button of tabs) button.setAttribute('aria-pressed',String(tab === button));
            void show();
        });
        void show();
    }
    return {register,clear,render,photo:current => pickFile(current,'photo','image/jpeg,image/png,image/webp','Add photo'),record,drawing,picker};
}
