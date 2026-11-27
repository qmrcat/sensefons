// S’executa abans de pintar la pàgina per evitar un flaix amb el tema equivocat.
try { document.documentElement.dataset.theme = localStorage.getItem('sense-fons-theme') === 'light' ? 'light' : 'dark'; } catch {}
