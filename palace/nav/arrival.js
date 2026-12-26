// Runs before everything else: shows the last frame of the page the visitor comes from, so walking through the door has no empty screen.
(() => {
  let v = null; try { v = JSON.parse(sessionStorage.getItem('palace.picture')); sessionStorage.removeItem('palace.picture'); } catch { /* private window */ }
  if (!v || !new URLSearchParams(location.search).has('nav')) return;
  const box = document.createElement('div'), img = new Image(), note = document.createElement('span'); box.id = 'arrival'; img.alt = ''; img.src = v.picture; note.textContent = v.note || ''; box.append(img, note); document.body.append(box);
})();
