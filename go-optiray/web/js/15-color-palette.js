/* Shared palette for subscription accents and routing groups. */
(function () {
    var menu, source, anchor, preview, caption;
    var selector = '.sub-row .color-btn, .mt-group-color, .xr-group-color';

    function showPreview(color, name) {
        preview.style.backgroundColor = color;
        caption.textContent = name || color.toUpperCase();
    }

    function currentPreview() {
        if (!source) return;
        var selected = OPTIRAY_COLOR_PALETTE.find(function (item) {
            return item.color.toLowerCase() === source.value.toLowerCase();
        });
        showPreview(source.value, selected && selected.name);
    }

    function choose(color) {
        var input = source;
        menu.hidePopover();
        if (!input || !input.isConnected || input.disabled) return;
        if (anchor && anchor.isConnected) anchor.focus({preventScroll: true});
        if (input.value.toLowerCase() === color.toLowerCase()) return;
        input.value = color;
        input.dispatchEvent(new Event('input', {bubbles: true}));
        input.dispatchEvent(new Event('change', {bubbles: true}));
    }

    function createMenu() {
        menu = document.createElement('div');
        menu.className = 'color-palette-menu';
        menu.popover = 'auto';
        menu.tabIndex = -1;
        menu.setAttribute('role', 'group');
        menu.setAttribute('aria-label', 'Выбор цвета');
        menu.innerHTML = '<div class="color-palette-preview"><span class="color-palette-circle" aria-hidden="true"></span><div><strong>Цвет</strong><small></small></div>'
            + '<button type="button" class="color-palette-close" title="Закрыть" aria-label="Закрыть палитру">'
            + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>'
            + '</button></div><div class="color-palette-grid"></div>';
        menu.querySelector('.color-palette-close').addEventListener('click', function () {
            menu.hidePopover();
            if (anchor && anchor.isConnected) anchor.focus({preventScroll: true});
        });
        preview = menu.querySelector('.color-palette-circle');
        caption = menu.querySelector('small');
        var grid = menu.querySelector('.color-palette-grid');
        OPTIRAY_COLOR_PALETTE.forEach(function (item) {
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'color-palette-swatch';
            button.style.setProperty('--swatch', item.color);
            button.dataset.color = item.color;
            button.title = item.name;
            button.setAttribute('aria-label', item.name);
            button.addEventListener('pointerenter', function () { showPreview(item.color, item.name); });
            button.addEventListener('pointerleave', currentPreview);
            button.addEventListener('focus', function () { showPreview(item.color, item.name); });
            button.addEventListener('blur', currentPreview);
            button.addEventListener('click', function () { choose(item.color); });
            grid.appendChild(button);
        });
        menu.addEventListener('toggle', function () {
            if (!menu.matches(':popover-open') && source) {
                if (anchor) anchor.setAttribute('aria-expanded', 'false');
                source = null;
                anchor = null;
            }
        });
        document.body.appendChild(menu);
    }

    function open(input, trigger) {
        if (!menu) createMenu();
        if (menu.matches(':popover-open')) {
            if (anchor === trigger) { menu.hidePopover(); return; }
            if (anchor) anchor.setAttribute('aria-expanded', 'false');
            menu.hidePopover();
        }
        source = input;
        anchor = trigger;
        anchor.setAttribute('aria-expanded', 'true');
        anchor.setAttribute('aria-haspopup', 'true');
        currentPreview();
        menu.querySelectorAll('.color-palette-swatch').forEach(function (button) {
            button.setAttribute('aria-pressed', String(button.dataset.color.toLowerCase() === input.value.toLowerCase()));
        });
        var rect = trigger.getBoundingClientRect();
        menu.showPopover();
        var left = Math.max(8, Math.min(rect.left, innerWidth - menu.offsetWidth - 8));
        var top = rect.bottom + 5;
        if (top + menu.offsetHeight > innerHeight - 8) top = Math.max(8, rect.top - menu.offsetHeight - 5);
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
        menu.focus({preventScroll: true});
        currentPreview();
    }

    document.addEventListener('click', function (event) {
        var input = event.target.closest(selector);
        if (!input || input.disabled) return;
        event.preventDefault();
        event.stopPropagation();
        open(input, input);
    }, true);

    document.addEventListener('DOMContentLoaded', function () {
        document.querySelectorAll('#servers_container .sub-section > .sub-header').forEach(function (header) {
            var id = header.parentElement.id.replace('sub-section-', '');
            var row = document.getElementById('sub-row-' + id);
            var input = row && row.querySelector('.color-btn');
            if (!input) return;
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'subscription-color-trigger';
            button.title = 'Выбрать цвет подписки';
            button.setAttribute('aria-label', button.title);
            button.setAttribute('aria-haspopup', 'true');
            button.setAttribute('aria-expanded', 'false');
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                if (!input.disabled) open(input, button);
            });
            header.appendChild(button);
        });
    });

    window.addEventListener('resize', function () {
        if (menu && menu.matches(':popover-open')) menu.hidePopover();
    });
})();
