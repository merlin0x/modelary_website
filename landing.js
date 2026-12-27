// The script of the landing page in both languages (index.html, ua/index.html).
{
    document.getElementById('year').textContent = new Date().getFullYear();

    // A flock after Vicsek: everyone turns towards the mean heading of the neighbours, with an error.
    // The colour is the direction; the trail is what the fading picture has not lost yet.
    const canvas = document.getElementById('flock');
    const noise = document.getElementById('noise');
    // Drawn by the processor: thousands of thin lines take the graphics card seconds a frame, the processor 12 ms.
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    const WHEEL = [[255, 92, 138], [255, 138, 76], [250, 196, 72], [98, 220, 130], [48, 214, 200], [64, 178, 255], [112, 128, 255], [196, 104, 255]];
    const HUES = 48, REACH = 44, SPEED = 1.7, TURN = 0.13, TAU = 2 * Math.PI;
    const colours = Array.from({ length: HUES }, (_, k) => {
        const p = (k / HUES) * WHEEL.length, [a, b] = [WHEEL[Math.floor(p)], WHEEL[(Math.floor(p) + 1) % WHEEL.length]];
        return `rgb(${a.map((v, c) => Math.round(v + (b[c] - v) * (p % 1))).join()})`;
    });
    let width = 0, height = 0, birds = [];
    const pointer = { x: -1e4, y: -1e4 }, phase = Math.random() * TAU;

    function resize() {
        const ratio = Math.min(1.5, window.devicePixelRatio || 1);
        const [w, h] = [canvas.clientWidth, canvas.clientHeight];
        if (w === width && h === height) return;
        const [sx, sy] = [w / (width || 1), h / (height || 1)];
        [width, height] = [w, h];
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        const count = Math.round(Math.min(2000, Math.max(360, (w * h) / 700)));
        birds.length = Math.min(birds.length, count);
        for (const b of birds) { b.x *= sx; b.y *= sy; }
        while (birds.length < count) {
            const [x, y] = [Math.random() * w, Math.random() * h];
            // Neighbours start with close headings, so the streams are there from the first frame.
            birds.push({ x, y, a: phase + 2.4 * Math.sin(x / 270 + phase) + 2 * Math.cos(y / 210 + x / 420), next: 0, east: 0, south: 0 });
        }
    }

    function step() {
        const columns = Math.max(1, Math.floor(width / REACH)), rows = Math.max(1, Math.floor(height / REACH));
        const cellOf = (b) => [Math.min(columns - 1, Math.floor((b.x / width) * columns)), Math.min(rows - 1, Math.floor((b.y / height) * rows))];
        const cells = Array.from({ length: columns * rows }, () => []);
        for (const b of birds) { const [i, j] = cellOf(b); b.east = Math.cos(b.a); b.south = Math.sin(b.a); cells[j * columns + i].push(b); }
        const error = noise.value ** 1.5 * 2.6;
        for (const b of birds) {
            const [i, j] = cellOf(b);
            let [x, y] = [0, 0];
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                for (const o of cells[((j + dj + rows) % rows) * columns + ((i + di + columns) % columns)]) {
                    let [dx, dy] = [Math.abs(o.x - b.x), Math.abs(o.y - b.y)];
                    dx = Math.min(dx, width - dx); dy = Math.min(dy, height - dy);
                    if (dx * dx + dy * dy < REACH * REACH) { x += o.east; y += o.south; }
                }
            }
            const off = Math.atan2(y, x) - b.a;
            b.next = b.a + TURN * Math.atan2(Math.sin(off), Math.cos(off)) + error * (Math.random() - 0.5);
            // The pointer is something to fly around.
            const [px, py] = [b.x - pointer.x, b.y - pointer.y];
            const near = 1 - Math.hypot(px, py) / 150;
            if (near > 0) { const away = Math.atan2(py, px) - b.next; b.next += 0.35 * near * Math.atan2(Math.sin(away), Math.cos(away)); }
        }
        const paths = Array.from({ length: HUES }, () => []);
        for (const b of birds) {
            b.a = b.next;
            const [x, y] = [b.x + SPEED * Math.cos(b.a), b.y + SPEED * Math.sin(b.a)];
            if (x >= 0 && x < width && y >= 0 && y < height) paths[Math.floor((((b.a / TAU) % 1) + 1) % 1 * HUES) % HUES].push(b.x, b.y, x, y);
            b.x = (x + width) % width;
            b.y = (y + height) % height;
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.035)';
        ctx.fillRect(0, 0, width, height);
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.8;
        paths.forEach((path, hue) => {
            ctx.beginPath();
            for (let k = 0; k < path.length; k += 4) { ctx.moveTo(path[k], path[k + 1]); ctx.lineTo(path[k + 2], path[k + 3]); }
            ctx.strokeStyle = colours[hue];
            ctx.stroke();
        });
    }

    resize();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    // A video plays while it is seen, so its story starts in front of the reader. With reduced motion
    // it waits for the button of its controls.
    const videos = document.querySelectorAll('video');
    const watch = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting || still.matches) target.pause();
            else target.play().catch(() => { target.controls = true; });
        }
    }, { threshold: 0.35 });
    for (const video of videos) { video.controls = still.matches; watch.observe(video); }

    // The first picture has short trails, they grow in motion; a still picture gets them whole.
    for (let k = still.matches ? 90 : 20; k > 0; k--) step();

    let seen = true, frame = 0, last = 0;
    // At most 60 steps a second: a faster screen must not make a faster flock.
    const run = (now) => {
        frame = 0;
        if (!seen || still.matches) return;
        if (now - last > 15) { last = now; step(); }
        frame = requestAnimationFrame(run);
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(run); };
    new ResizeObserver(() => { resize(); wake(); }).observe(canvas);
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(canvas);
    still.addEventListener('change', wake);
    const hero = canvas.parentElement;
    hero.addEventListener('pointermove', (e) => { const box = canvas.getBoundingClientRect(); pointer.x = e.clientX - box.left; pointer.y = e.clientY - box.top; });
    hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });
    wake();
}
