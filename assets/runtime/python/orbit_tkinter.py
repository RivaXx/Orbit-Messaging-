"""Orbit's browser widget adapter; not a desktop Tcl/Tk installation.
Supported widgets render in an isolated frame. Unsupported APIs fail explicitly.
"""
import sys as _sys, types as _types, json as _json
_widgets, _callbacks, _timers = {}, {}, {}
_next_id, _default_root, _gui_active = 0, None, False

class _OrbitMainloop(BaseException): pass
class TclError(Exception): pass

class Variable:
    def __init__(self, master=None, value='', name=None): self.value, self.watchers = value, []
    def get(self): return self.value
    def set(self, value):
        self.value = value
        for fn in self.watchers: fn('variable', '', 'write')
    def trace_add(self, mode, callback): self.watchers.append(callback); return str(len(self.watchers))
class StringVar(Variable):
    def get(self): return str(self.value)
class IntVar(Variable):
    def get(self): return int(self.value or 0)
class DoubleVar(Variable):
    def get(self): return float(self.value or 0)
class BooleanVar(Variable):
    def get(self): return bool(self.value)

class Widget:
    kind = 'frame'
    def __init__(self, master=None, cnf=None, **kw):
        global _next_id
        if len(_widgets) >= 200: raise TclError('Orbit GUI supports up to 200 widgets per window')
        _next_id += 1; self.id = str(_next_id)
        self.master = master if master is not None else _default_root
        self.children, self.options, self.layout, self.events = [], dict(cnf or {}, **kw), {}, {}
        self.value, self.items = '', []
        _widgets[self.id] = self
        if self.master: self.master.children.append(self)
    def configure(self, cnf=None, **kw):
        self.options.update(dict(cnf or {}, **kw))
        menu = self.options.get('menu')
        if isinstance(menu, Widget): menu.layout = {'method': 'pack'}
    config = configure
    def cget(self, name): return self.options.get(name)
    def __getitem__(self, name): return self.cget(name)
    def __setitem__(self, name, value): self.configure(**{name: value})
    def pack(self, cnf=None, **kw): self.layout = dict(cnf or {}, **kw, method='pack')
    def grid(self, cnf=None, **kw): self.layout = dict(cnf or {}, **kw, method='grid')
    def place(self, cnf=None, **kw): self.layout = dict(cnf or {}, **kw, method='place')
    def pack_forget(self): self.layout = {}
    grid_forget = pack_forget
    place_forget = pack_forget
    def bind(self, sequence, func, add=None): self.events[sequence] = func
    def destroy(self):
        global _gui_active
        for child in self.children[:]: child.destroy()
        if self.master and self in self.master.children: self.master.children.remove(self)
        _widgets.pop(self.id, None)
        if self.kind == 'window': _gui_active = any(w.kind == 'window' for w in _widgets.values())
    def winfo_children(self): return self.children[:]
    def winfo_exists(self): return int(self.id in _widgets)
    def focus_set(self): self.options['focus'] = True
    def rowconfigure(self, index, **kw): self.options.setdefault('rows', {})[str(index)] = kw
    def columnconfigure(self, index, **kw): self.options.setdefault('columns', {})[str(index)] = kw
    grid_rowconfigure = rowconfigure
    grid_columnconfigure = columnconfigure
    def after(self, delay, callback=None, *args):
        global _next_id
        if not callable(callback): raise TclError('after() needs a callback in the Orbit GUI')
        if len(_timers) >= 32: raise TclError('Too many GUI timers')
        _next_id += 1; key = 'timer-' + str(_next_id)
        _callbacks[key] = lambda: callback(*args)
        _timers[key] = max(16, min(86400000, int(delay)))
        return key
    def after_cancel(self, key): _timers.pop(key, None); _callbacks.pop(key, None)
    def update(self): _orbit_gui_flush()
    update_idletasks = update
    def mainloop(self, n=0):
        global _gui_active
        _gui_active = True
        raise _OrbitMainloop()
    def quit(self): self.destroy()

class Tk(Widget):
    kind = 'window'
    def __init__(self, *args, **kw):
        global _default_root
        super().__init__(master=None, **kw)
        if self.master and self in self.master.children: self.master.children.remove(self)
        self.master = None; _default_root = self
        self.options['title'] = 'Python window'
    def title(self, value=None):
        if value is not None: self.options['title'] = str(value)
        return self.options['title']
    def geometry(self, value=None):
        if value is not None: self.options['geometry'] = str(value)
        return self.options.get('geometry', '')
    def resizable(self, width=True, height=True): self.options['resizable'] = [bool(width), bool(height)]
    def protocol(self, name, callback):
        if name != 'WM_DELETE_WINDOW': raise TclError('Unsupported window protocol: ' + name)
        self.events['close'] = callback
class Toplevel(Tk):
    def __init__(self, master=None, **kw):
        Widget.__init__(self, master=master, **kw); self.options['title'] = 'Python window'
class Frame(Widget): pass
class LabelFrame(Frame): kind = 'labelframe'
class Label(Widget): kind = 'label'
class Button(Widget):
    kind = 'button'
    def invoke(self):
        command = self.options.get('command')
        if callable(command): return command()
class Entry(Widget):
    kind = 'entry'
    def get(self):
        var = self.options.get('textvariable'); return str(var.get()) if isinstance(var, Variable) else self.value
    def insert(self, index, text):
        index = len(self.get()) if str(index) == 'end' else max(0, int(index))
        self._set(self.get()[:index] + str(text) + self.get()[index:])
    def delete(self, first, last=None):
        start = 0 if str(first) == '1.0' else int(first)
        end = len(self.get()) if last == 'end' else int(last) if last is not None else start + 1
        self._set(self.get()[:start] + self.get()[end:])
    def _set(self, value):
        self.value = str(value)[:20000]
        var = self.options.get('textvariable')
        if isinstance(var, Variable): var.set(self.value)
class Text(Entry):
    kind = 'text'
    def get(self, *args): return self.value
    def insert(self, index, text): self.value = (str(text) + self.value if str(index) == '1.0' else self.value + str(text))[:20000]
    def delete(self, *args): self.value = ''
class Checkbutton(Button): kind = 'checkbutton'
class Radiobutton(Button): kind = 'radiobutton'
class Scale(Entry): kind = 'scale'
class Spinbox(Entry): kind = 'spinbox'
class Combobox(Entry): kind = 'combobox'
class Listbox(Widget):
    kind = 'listbox'
    def insert(self, index, *values):
        if len(self.items) + len(values) > 1000: raise TclError('Listbox limit: 1000 items')
        index = len(self.items) if index == 'end' else int(index)
        self.items[index:index] = [str(value) for value in values]
    def get(self, first, last=None): return self.items[int(first)] if last is None else tuple(self.items[int(first):None if last == 'end' else int(last) + 1])
    def curselection(self): return tuple(self.options.get('selection', []))
class Canvas(Widget):
    kind = 'canvas'
    def _item(self, kind, coords, kw):
        if len(self.items) >= 1000: raise TclError('Canvas limit: 1000 shapes')
        self.items.append({'kind': kind, 'coords': list(coords), 'options': kw, 'id': len(self.items) + 1}); return len(self.items)
    def create_line(self, *coords, **kw): return self._item('line', coords, kw)
    def create_rectangle(self, *coords, **kw): return self._item('rectangle', coords, kw)
    def create_oval(self, *coords, **kw): return self._item('oval', coords, kw)
    def create_polygon(self, *coords, **kw): return self._item('polygon', coords, kw)
    def create_text(self, *coords, **kw): return self._item('text', coords, kw)
    def delete(self, target): self.items = [] if target == 'all' else [item for item in self.items if item['id'] != target]
    def coords(self, target, *coords):
        item = next(item for item in self.items if item['id'] == int(target))
        if coords: item['coords'] = list(coords)
        return item['coords']
    def itemconfigure(self, target, **kw): next(item for item in self.items if item['id'] == int(target))['options'].update(kw)
    itemconfig = itemconfigure

class Menu(Widget):
    kind = 'menu'
    def add_command(self, **kw):
        if len(self.items) >= 100: raise TclError('Menu limit: 100 entries')
        key = 'menu-' + self.id + '-' + str(len(self.items))
        callback = kw.pop('command', None)
        if callable(callback): _callbacks[key] = callback
        self.items.append(dict(kw, kind='command', callback=key))
    def add_cascade(self, **kw):
        menu = kw.pop('menu', None)
        if not isinstance(menu, Menu): raise TclError('Cascade requires a Menu')
        self.items.append(dict(kw, kind='cascade', menu=menu.id))
    def add_separator(self): self.items.append({'kind': 'separator'})
    def invoke(self, index):
        item = self.items[int(index)]
        if item.get('state') != 'disabled':
            fn = _callbacks.get(item.get('callback'))
            if fn: return fn()
    def entryconfigure(self, index, **kw): self.items[int(index)].update(kw)
    entryconfig = entryconfigure
    def delete(self, first, last=None): del self.items[int(first):int(last if last is not None else first) + 1]

class Notebook(Widget):
    kind = 'notebook'
    def add(self, child, **kw):
        if child.master is not self: raise TclError('Notebook page must belong to this Notebook')
        child.layout = {'method': 'notebook'}
        self.items.append({'id': child.id, 'text': str(kw.get('text', 'Page'))})
        self.options.setdefault('selected', child.id)
    def select(self, tab=None):
        if tab is not None:
            key = tab.id if isinstance(tab, Widget) else self.items[tab]['id'] if isinstance(tab, int) else str(tab)
            if key not in self.tabs(): raise TclError('Unknown notebook page')
            self.options['selected'] = key
        return self.options.get('selected', '')
    def tabs(self): return tuple(i['id'] for i in self.items)
    def forget(self, tab):
        key = tab.id if isinstance(tab, Widget) else str(tab)
        self.items = [i for i in self.items if i['id'] != key]
        if self.options.get('selected') == key: self.options['selected'] = self.items[0]['id'] if self.items else ''

class Progressbar(Widget):
    kind = 'progressbar'
    def step(self, amount=1.0):
        var = self.options.get('variable')
        value = float(var.get() if isinstance(var, Variable) else self.options.get('value', 0))
        value = (value + float(amount)) % (float(self.options.get('maximum', 100)) or 100)
        if isinstance(var, Variable): var.set(value)
        else: self.options['value'] = value
    def start(self, interval=50):
        self.stop()
        def tick():
            if not self.winfo_exists(): return
            self.step(); self._timer = self.after(max(50, int(interval)), tick)
        self._timer = self.after(max(50, int(interval)), tick)
    def stop(self):
        if hasattr(self, '_timer'): self.after_cancel(self._timer)

class PhotoImage:
    def __init__(self, name=None, cnf=None, master=None, **kw):
        import base64, struct
        value = kw.get('data', '')
        if kw.get('file'): raise NotImplementedError('Use PhotoImage(data=base64_png); desktop image files are unavailable')
        if not isinstance(value, str) or len(value) > 133336: raise TclError('PNG image limit: 100 KB')
        try: raw = base64.b64decode(value, validate=True)
        except Exception: raise TclError('PhotoImage requires base64 PNG data')
        if len(raw) < 24 or raw[:8] != b'\x89PNG\r\n\x1a\n': raise TclError('PhotoImage supports PNG data')
        self._width, self._height = struct.unpack('>II', raw[16:24])
        if not (0 < self._width <= 2048 and 0 < self._height <= 2048): raise TclError('PNG dimensions exceed 2048')
        self.data = 'data:image/png;base64,' + value
    def width(self): return self._width
    def height(self): return self._height

def _orbit_gui_snapshot():
    def encode(widget):
        options = {k: v.get() if isinstance(v, Variable) else v.data if isinstance(v, PhotoImage) else v for k, v in widget.options.items() if not callable(v)}
        if widget.kind in ('entry', 'text', 'scale', 'spinbox', 'combobox'): options['value'] = widget.get()
        if isinstance(widget.options.get('variable'), Variable): options['variable_name'] = str(id(widget.options['variable']))
        return {'id': widget.id, 'kind': widget.kind, 'options': options, 'layout': widget.layout,
                'events': list(widget.events), 'items': widget.items, 'children': [encode(c) for c in widget.children if c.kind != 'window' and (c.layout or c.kind == 'menu')]}
    data = {'windows': [encode(w) for w in _widgets.values() if w.kind == 'window'], 'timers': _timers, 'active': _gui_active}
    text = _json.dumps(data, default=str)
    if len(text) > 300000: raise TclError('GUI output is too large')
    return text

def _orbit_gui_flush(): _orbit_gui_emit(_orbit_gui_snapshot())
def _orbit_gui_dispatch(payload):
    data = _json.loads(payload); key, event = str(data.get('id', '')), str(data.get('event', ''))
    if event == 'timer':
        fn = _callbacks.pop(key, None); _timers.pop(key, None)
        if fn: fn()
        return
    widget = _widgets.get(key)
    if widget is None: return
    if event == 'menu' and isinstance(widget, Menu): widget.invoke(int(data.get('value', 0)))
    if event == 'select' and isinstance(widget, Notebook):
        widget.select(data.get('value')); event = '<<NotebookTabChanged>>'
    if event == 'change':
        if isinstance(widget, Entry): widget._set(data.get('value', ''))
        elif widget.kind in ('checkbutton', 'radiobutton'):
            var = widget.options.get('variable')
            if isinstance(var, Variable):
                var.set(widget.options.get('value', 1) if widget.kind == 'radiobutton' else widget.options.get('onvalue', 1) if data.get('value') else widget.options.get('offvalue', 0))
        elif widget.kind == 'listbox': widget.options['selection'] = data.get('value', [])
    callback = widget.options.get('command') if event in ('click', 'change') else None
    if callable(callback): callback(widget.get()) if widget.kind == 'scale' else callback()
    fn = widget.events.get(event) or widget.events.get('<Button-1>' if event == 'click' else '<KeyRelease>' if event == 'change' else '')
    if fn:
        if event == 'close': fn()
        else: fn(_types.SimpleNamespace(widget=widget, x=data.get('x', 0), y=data.get('y', 0), char=data.get('char', ''), keysym=data.get('key', '')))
    elif event == 'close': widget.destroy()

_tk = _types.ModuleType('tkinter')
_names = ['Tk', 'Toplevel', 'Widget', 'Frame', 'LabelFrame', 'Label', 'Button', 'Entry', 'Text', 'Checkbutton', 'Radiobutton', 'Scale', 'Spinbox', 'Listbox', 'Canvas', 'Variable', 'StringVar', 'IntVar', 'DoubleVar', 'BooleanVar', 'TclError', 'Menu', 'PhotoImage']
for _name in _names: setattr(_tk, _name, globals()[_name])
for _name in ['END', 'INSERT', 'BOTH', 'LEFT', 'RIGHT', 'TOP', 'BOTTOM', 'X', 'Y', 'N', 'S', 'E', 'W', 'NW', 'NE', 'SW', 'SE', 'NSEW', 'HORIZONTAL', 'VERTICAL', 'NORMAL', 'DISABLED', 'SUNKEN', 'RAISED', 'FLAT', 'RIDGE', 'GROOVE', 'SOLID', 'SINGLE', 'MULTIPLE', 'EXTENDED']:
    setattr(_tk, _name, _name.lower())
def _unsupported(name):
    if name.startswith('__'): raise AttributeError(name)
    raise NotImplementedError('Orbit GUI does not support tkinter.' + name + '; desktop Tcl/Tk extensions are unavailable on Android')
_tk.__getattr__ = _unsupported
_tk.mainloop = lambda: _default_root.mainloop() if _default_root else None
_ttk = _types.ModuleType('tkinter.ttk')
for _name in ['Frame', 'LabelFrame', 'Label', 'Button', 'Entry', 'Checkbutton', 'Radiobutton', 'Scale', 'Spinbox', 'Combobox', 'Notebook', 'Progressbar']:
    setattr(_ttk, _name, globals()[_name])
_ttk.__getattr__ = _unsupported; _tk.ttk = _ttk
_sys.modules['tkinter'] = _tk; _sys.modules['tkinter.ttk'] = _ttk
