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

    window.openOrbitNoteMap = ({title, read, write}) => {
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
        dialog.append(header, make('p','Indent a line in the note to make it a child branch.'), status, map);
        dialog.onclose = () => dialog.remove();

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
            lines.splice(at, 0, ' '.repeat(parent ? parent.indent + 2 : 0) + '- New branch');
            try {
                outline(lines.join('\n'));
                write(lines.join('\n'));
                render();
                const field = map.querySelector('[data-map-index="' + at + '"]');
                field?.focus();
                field?.select();
            } catch (error) {
                status.textContent = error.message;
            }
        }

        function branch(node) {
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
                write(lines.join('\n'));
            };
            const child = button('+', () => add(node));
            child.setAttribute('aria-label','Add child branch');
            row.append(field, child);
            item.append(row);
            if (node.children.length) {
                const children = make('ul');
                children.append(...node.children.map(branch));
                item.append(children);
            }
            return item;
        }

        function render() {
            const {roots} = outline(read());
            status.textContent = '';
            const tree = make('div', '', 'orbit-map-tree');
            tree.append(make('strong', title || 'Untitled note', 'orbit-map-root'));
            const list = make('ul');
            list.append(...roots.map(branch));
            tree.append(list);
            map.replaceChildren(tree, button('Add main branch', () => add(null)));
        }
        render();
        document.body.append(dialog);
        dialog.showModal();
    };
})();
