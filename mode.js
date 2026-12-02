// Velger versjon (enkel / par) før siden tegnes, så det ikke blinker.
document.documentElement.dataset.mode =
  new URLSearchParams(location.search).get('invitasjon') === 'par' ? 'par' : 'enkel';
