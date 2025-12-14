// Navigation active state
document.addEventListener('DOMContentLoaded', () => {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.nav-link');
  
  navLinks.forEach(link => {
    const linkPath = new URL(link.href).pathname;
    if (currentPath === linkPath || 
        (currentPath === '/' && linkPath === '/index.html') ||
        (currentPath.includes('projects') && linkPath.includes('projects'))) {
      link.classList.add('active');
    }
  });
});

