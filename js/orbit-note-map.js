(() => {
    function outline(text) {
        const lines = text.split('\n');
        const roots = [], stack = [];
        let count = 0;
        lines.forEach((line, index) => {
            if (!line.trim()) return;
            if (++count > 250) throw Error('Mind maps support up to 250 branches.');
            const prefix = line.match(/^\s*(?:(?:[-*+] |\d+[.)] )(?:\[[ xX]\] )?)?/)[0];
            const indent = line.match(/^[ \t]*/)[0].replaceAll('\t', '  ').length;
            while (stack.length && stack.at(-1).indent >= indent) stack.pop();
            if (stack.length >= 16) throw Error('Mind maps support up to 16 levels of branches.');
            const node = {index, indent, prefix, label:line.slice(prefix.length), children:[]};
            (stack.at(-1)?.children || roots).push(node);
            stack.push(node);
        });
        return {lines, roots};
    }

    window.orbitMapPreview=(target,title,text,edit)=>{
        const tree=document.createElement('div');tree.className='orbit-map-tree';
        const root=document.createElement('strong');root.className='orbit-map-root';root.textContent=title||'Central topic';
        function list(nodes){
            const ul=document.createElement('ul');
            for(const node of nodes){
                const li=document.createElement('li'),label=document.createElement('span');
                label.className='orbit-map-node';label.textContent=node.label;li.append(label);
                if(node.children.length)li.append(list(node.children));ul.append(li);
            }
            return ul;
        }
        const btn=document.createElement('button');btn.type='button';btn.textContent='Edit mind map ↗';btn.onclick=edit;
        const pane=document.createElement('div');pane.className='orbit-map-canvas';
        try{tree.append(root,list(outline(text).roots));pane.append(tree);}
        catch(e){pane.textContent=e.message+' Use Edit to change the outline.';}
        target.replaceChildren(btn,pane);
    };
    window.openOrbitNoteMap = ({title, read, write, rename, finish}) => {
        const dialog = document.createElement('dialog');
        dialog.className = 'orbit-note-map';
        dialog.setAttribute('aria-label', 'Mind map');
        const make = (tag, text, css) => {
            const el = document.createElement(tag);
            if (text) el.textContent = text;
            if (css) el.className = css;
            return el;
        };
        const button = (label, action) => {
            const btn = make('button', label);
            btn.type = 'button';
            btn.onclick = action;
            return btn;
        };
        const header = make('header');
        const map = make('div', '', 'orbit-map-canvas');
        const status = make('p', '', 'orbit-map-status');
        status.setAttribute('role', 'status');
        header.append(make('h2','Mind map'), button('Done', () => dialog.close()));
        const bar = make('div','','map-actions');
        const zoomLabel = button('100%',()=>zoom(1));
        const undo = button('Undo',()=>{if(history.length){write(history.pop());render();fit();}});
        const history = [];
        let scale = 1;
        const stage = make('div','','map-stage');
        map.append(stage);
        let tx=0,ty=0,drag=null;
        function place(){
            stage.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';
            map.style.backgroundPosition=tx+'px '+ty+'px,center';
            zoomLabel.textContent=Math.round(scale*100)+'%';
        }
        function zoom(value,x=map.clientWidth/2,y=map.clientHeight/2){
            const next=Math.max(.05,Math.min(3,value));
            tx=x-(x-tx)*next/scale;ty=y-(y-ty)*next/scale;
            scale=next;place();
        }
        function fit(){
            scale=Math.max(.05,Math.min(1,map.clientWidth/stage.offsetWidth,map.clientHeight/stage.offsetHeight));
            tx=(map.clientWidth-stage.offsetWidth*scale)/2;
            ty=(map.clientHeight-stage.offsetHeight*scale)/2;place();
        }
        function reveal(field){
            if(!field)return;
            const r=map.getBoundingClientRect(),f=field.closest('.orbit-map-node').getBoundingClientRect();
            tx+=r.left+r.width/2-(f.left+f.right)/2;
            ty+=r.top+r.height/2-(f.top+f.bottom)/2;place();
        }
        map.onpointerdown=e=>{
            if(e.target.closest('textarea,button')||!e.isPrimary)return;
            map.setPointerCapture(e.pointerId);
            drag={id:e.pointerId,x:e.clientX-tx,y:e.clientY-ty};
        };
        map.onpointermove=e=>{
            if(drag?.id!==e.pointerId)return;
            tx=e.clientX-drag.x;ty=e.clientY-drag.y;place();
        };
        map.onpointerup=map.onpointercancel=()=>{drag=null;};
        map.addEventListener('focusin',e=>{
            if(e.target.dataset.mapIndex!==undefined)reveal(e.target);
        });
        let pinch;
        function pair(e){
            const [a,b]=e.touches,r=map.getBoundingClientRect();
            return {x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
        }
        map.ontouchstart=e=>{if(e.touches.length===2){drag=null;pinch=pair(e);}};
        map.addEventListener('touchmove',e=>{
            if(e.touches.length!==2||!pinch)return;
            e.preventDefault();
            const next=pair(e);
            zoom(scale*next.d/pinch.d,pinch.x,pinch.y);
            tx+=next.x-pinch.x;ty+=next.y-pinch.y;pinch=next;place();
        },{passive:false});
        map.onwheel=e=>{
            e.preventDefault();const r=map.getBoundingClientRect();
            if(e.ctrlKey)zoom(scale*Math.exp(-e.deltaY*.005),e.clientX-r.left,e.clientY-r.top);
            else{tx-=e.deltaX;ty-=e.deltaY;place();}
        };
        function control(label,action,name){
            const b=button(label,action);b.title=name;b.setAttribute('aria-label',name);return b;
        }
        bar.append(control('−',()=>zoom(scale/1.2),'Zoom out'),zoomLabel,control('+',()=>zoom(scale*1.2),'Zoom in'),button('Fit',fit),undo);
        const addRoot=button('+ Main branch',()=>add(null));
        header.insertBefore(make('span','','map-space'),header.lastChild);
        dialog.append(header,bar,status,map,addRoot);
        dialog.onclose=()=>{dialog.remove();finish();};
        function change(value){
            outline(value);
            history.push(read());
            if(history.length>30)history.shift();
            write(value);undo.disabled=false;
        }
        function remove(node){
            const {lines}=outline(read());
            let end=node.index+1;
            while(end<lines.length&&(!lines[end].trim()||lines[end].match(/^[ 	]*/)[0].replaceAll('	','  ').length>node.indent))end++;
            const descendants=lines.slice(node.index+1,end).filter(x=>x.trim()).length;
            const menu=make('dialog','','map-delete');
            const drop=all=>{
                if(!all){
                    const shift=node.children[0].indent-node.indent;
                    for(let i=node.index+1;i<end;i++){
                        const line=lines[i].replace(/^[ \t]*/,prefix=>prefix.replaceAll('\t','  '));
                        lines[i]=line.slice(shift);
                    }
                }
                lines.splice(node.index,all?end-node.index:1);
                change(lines.join('\n'));menu.close();render();fit();
            };
            menu.append(make('h3','Remove “'+node.label.slice(0,50)+'”?'));
            if(descendants)menu.append(button('Only this topic · keep children',()=>drop(false)));
            menu.append(button(descendants?'Delete branch + '+descendants+' nested topics':'Delete topic',()=>drop(true)),button('Cancel',()=>menu.close()));
            dialog.append(menu);menu.onclose=()=>menu.remove();menu.showModal();
        }

        function add(parent) {
            const {lines} = outline(read());
            let at = lines.length;
            if (parent) {
                at = parent.index + 1;
                while (at < lines.length) {
                    const line = lines[at];
                    const indent = line.match(/^[ \t]*/)[0].replaceAll('\t', '  ').length;
                    if (line.trim() && indent <= parent.indent) break;
                    at++;
                }
            } else if (!read()) {
                lines.length = 0;
                at = 0;
            }
            lines.splice(at, 0, ' '.repeat(parent ? (parent.children[0]?.indent ?? parent.indent + 2) : 0) + '- New branch');
            try {
                outline(lines.join('\n'));
                change(lines.join('\n'));
                render();
                const field = map.querySelector('[data-map-index="' + at + '"]');
                reveal(field);
                field?.focus({preventScroll:true});
                field?.select();
            } catch (error) {
                status.textContent = error.message;
            }
        }

        function arrange(node,index,siblings){
            const {lines}=outline(read());
            const end=n=>n.children.length?end(n.children.at(-1)):n.index+1;
            const menu=make('dialog','','map-delete');
            menu.append(make('h3','Arrange branch'));
            function apply(at,insert){
                if(insert)lines.splice(at,0,' '.repeat(node.indent)+'- New branch');
                else{
                    const group=lines.splice(node.index,end(node)-node.index);
                    if(at>node.index)at-=group.length;
                    lines.splice(at,0,...group);
                }
                try{change(lines.join('\n'));}catch(error){menu.close();status.textContent=error.message;return;}
                menu.close();render();
                const field=stage.querySelector('[data-map-index="'+at+'"]');
                reveal(field);
                if(insert){field.focus({preventScroll:true});field.select();}
            }
            const up=button('↑ Move up',()=>apply(siblings[index-1].index,false));
            const down=button('↓ Move down',()=>apply(end(siblings[index+1]),false));
            up.disabled=!index;down.disabled=index===siblings.length-1;
            menu.append(button('＋ Add above',()=>apply(node.index,true)),button('＋ Add below',()=>apply(end(node),true)),
                up,down,button('Cancel',()=>menu.close()));
            dialog.append(menu);menu.onclose=()=>menu.remove();menu.showModal();
        }
        function branch(node,index,siblings) {
            const item = make('li');
            const row = make('div', '', 'orbit-map-node');
            const field = make('textarea');
            field.rows = 2;
            field.value = node.label;
            field.dataset.mapIndex = node.index;
            field.setAttribute('aria-label','Branch text');
            field.onchange = () => {
                const {lines} = outline(read());
                const value = field.value.replace(/[\r\n]+/g,' ').trim();
                if (!value) { field.value = node.label; return; }
                lines[node.index] = node.prefix + value;
                node.label = field.value = value;
                change(lines.join('\n'));
            };
            const child = button('+', () => add(node));
            child.setAttribute('aria-label','Add child branch');
            row.append(field,control('↕',()=>arrange(node,index,siblings),'Arrange branch'), child,control('×',()=>remove(node),'Delete branch'));
            item.append(row);
            if (node.children.length) {
                const children = make('ul');
                const collapse=control('−',()=>{
                    children.hidden=!children.hidden;
                    collapse.textContent=children.hidden?'›':'−';
                    collapse.setAttribute('aria-expanded',String(!children.hidden));
                    collapse.setAttribute('aria-label',children.hidden?'Expand branch':'Collapse branch');
                },'Collapse branch');
                collapse.setAttribute('aria-expanded','true');
                row.insertBefore(collapse,child);
                children.append(...node.children.map(branch));
                item.append(children);
            }
            return item;
        }

        function render() {
            const {roots} = outline(read());
            status.textContent = 'Drag to pan · + adds a child · ↕ adds or moves siblings';
            const tree = make('div', '', 'orbit-map-tree');
            const root=make('textarea','','orbit-map-root');
            root.value=title;root.placeholder='Central topic';root.setAttribute('aria-label','Central topic');
            root.oninput=()=>{title=root.value.replace(/[\r\n]+/g,' ');rename(title);};
            tree.append(root);
            undo.disabled=!history.length;
            const list = make('ul');
            list.append(...roots.map(branch));
            tree.append(list);
            stage.replaceChildren(tree);
        }
        render();
        document.body.append(dialog);
        dialog.showModal();
        fit();
        status.textContent="Drag to pan · + adds a child · ↕ adds or moves siblings";
        if(!read())stage.querySelector("textarea").focus();
    };
})();
