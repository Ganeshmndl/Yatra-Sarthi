export const scrollToSection = (sectionId) => {
  const element = document.getElementById(sectionId);
  if (element) {
    const headerOffset = 80; // Account for fixed header
    const elementPosition = element.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: offsetPosition,
      behavior: 'smooth'
    });
  }
};

export const handleSectionClick = (sectionId, event, closeDrawer) => {
  event.preventDefault();
  
  // Close drawer if provided (for mobile)
  if (closeDrawer) {
    closeDrawer();
  }
  
  // If we're not on the landing page, navigate first then scroll
  if (window.location.pathname !== '/') {
    window.location.href = `/${sectionId}`;
    return;
  }
  
  // Scroll to section
  scrollToSection(sectionId);
  
  // Update URL hash without scrolling
  history.pushState(null, null, `#${sectionId}`);
};