/**
 * The values collected from the form and shared by the preview and PDF.
 */
interface ResumeData {
    name: string;
    mainSkill: string;
    contact: string;
    education: string;
    skills: string;
    workExperience: string;
    about: string;
  }

  /**
   * The small part of jsPDF's API used here; jsPDF is loaded from a CDN and has no local type package.
   */
  interface PdfDocument {
    internal: { pageSize: { getWidth(): number; getHeight(): number } };
    setFont(name: string, style?: string): void;
    setFontSize(size: number): void;
    setTextColor(red: number, green?: number, blue?: number): void;
    setDrawColor(red: number, green?: number, blue?: number): void;
    setLineWidth(width: number): void;
    text(text: string | string[], x: number, y: number): void;
    line(x1: number, y1: number, x2: number, y2: number): void;
    splitTextToSize(text: string, width: number): string[];
    save(filename: string): void;
  }

  // The jsPDF UMD script exposes this global in the browser.
  declare const jspdf: { jsPDF: new (options: { unit: 'mm'; format: 'a4' }) => PdfDocument };

  // Keep the submitted values so the button exports the same resume shown in the preview.
  let currentResumeData: ResumeData | null = null;

  /**
   * Copies the submitted form values into the matching elements in the on-page resume preview.
   */
  function updateResume(data: ResumeData): void {
    const resumeElements = {
      name: document.getElementById('name') as HTMLHeadingElement,
      main: document.getElementById('main') as HTMLHeadingElement,
      email: document.getElementById('email') as HTMLParagraphElement,
      education: document.getElementById('education') as HTMLHeadingElement,
      skills: document.getElementById('skill-list') as HTMLParagraphElement,
      work: document.getElementById('work') as HTMLHeadingElement,
      about: document.getElementById('about') as HTMLParagraphElement,
    };

    resumeElements.name.textContent = data.name;
    resumeElements.main.textContent = data.mainSkill;
    resumeElements.email.textContent = `✉ ${data.contact}`;
    resumeElements.education.textContent = data.education;
    resumeElements.skills.textContent = data.skills;
    resumeElements.work.textContent = data.workExperience;
    resumeElements.about.textContent = data.about;
  }

  /**
   * Handles form submission without reloading the page, then stores and displays the resume.
   * PDF creation is left to the separate Download PDF button.
   */
  function handleSubmit(e: Event): void {
    e.preventDefault();
  
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const resumeData: ResumeData = {
      name: formData.get('name-form') as string,
      mainSkill: formData.get('main-skill') as string,
      contact: formData.get('contact') as string,
      education: formData.get('edu') as string,
      skills: formData.get('skills') as string,
      workExperience: formData.get('work-xp') as string,
      about: formData.get('abt') as string,
    };
  
    currentResumeData = resumeData;
    updateResume(resumeData);
  

    const resume = document.getElementById('resume') as HTMLDivElement;
    resume.style.display = 'block';
  }

  /**
   * Builds a text-based, single-page A4 PDF with jsPDF, using the resume's submitted values.
   * Long content is wrapped and the body font is reduced as needed; entries that still cannot
   * fit legibly are rejected instead of being clipped or split onto another page.
   */
  function downloadResumePdf(data: ResumeData): void {
    if (typeof jspdf === 'undefined') {
      alert('The PDF library did not load. Check your internet connection and try again.');
      return;
    }

    // Start an A4 document and reserve matching margins for the header and section text.
    const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    const margin = 16;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const contentWidth = pageWidth - margin * 2;
    let y = margin + 8;

    // Draw the name, main skill, and contact first to create a compact resume header.
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(24);
    const nameLines = pdf.splitTextToSize(data.name, contentWidth);
    pdf.setTextColor(44, 62, 80);
    pdf.text(nameLines, margin, y);
    y += nameLines.length * 9 + 2;

    pdf.setFontSize(12);
    const skillLines = pdf.splitTextToSize(data.mainSkill, contentWidth);
    pdf.text(skillLines, margin, y);
    y += skillLines.length * 5 + 2;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    const contactLines = pdf.splitTextToSize(data.contact, contentWidth);
    pdf.setTextColor(52, 152, 219);
    pdf.text(contactLines, margin, y);
    y += contactLines.length * 4.5 + 5;

    pdf.setDrawColor(52, 152, 219);
    pdf.setLineWidth(0.7);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Keep the remaining form fields together as named sections so none are omitted.
    const sections = [
      { title: 'About me', value: data.about },
      { title: 'Skills', value: data.skills },
      { title: 'Work Experience', value: data.workExperience },
      { title: 'Education', value: data.education },
    ];
    let fontSize: number;
    let layouts: { title: string; lines: string[] }[] = [];

    // Estimate the wrapped text height and shrink the body text in small steps until it fits.
    for (fontSize = 10; fontSize >= 7; fontSize -= 0.5) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(fontSize);
      layouts = sections.map(section => ({
        title: section.title,
        lines: pdf.splitTextToSize(section.value, contentWidth),
      }));

      const contentHeight = layouts.reduce(
        (height, section) => height + 8 + section.lines.length * fontSize * 0.48 + 5,
        0,
      );
      if (y + contentHeight <= pageHeight - margin) break;
    }

    if (fontSize < 7) {
      alert('This resume is too long for one page. Please shorten the form entries and try again.');
      return;
    }

    // Render each section title, blue divider, and wrapped value using the project's colors.
    for (const section of layouts) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(fontSize + 2);
      pdf.setTextColor(44, 62, 80);
      pdf.text(section.title, margin, y);
      y += 2.5;

      pdf.setDrawColor(52, 152, 219);
      pdf.setLineWidth(0.4);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 6;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(51, 51, 51);
      pdf.text(section.lines, margin, y);
      y += section.lines.length * fontSize * 0.48 + 5;
    }

    // Make a filesystem-friendly filename from the resume owner's name, then start the download.
    const filename = `${data.name.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'resume'}-resume.pdf`;
    pdf.save(filename);
  }
  

  /**
   * Waits for the page elements to exist, then connects the form and download button to their handlers.
   */
  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('resume-form') as HTMLFormElement;
    form.addEventListener('submit', handleSubmit);

    const downloadButton = document.getElementById('download-pdf') as HTMLButtonElement;
    // Export only after submission has provided data for the preview.
    downloadButton.addEventListener('click', () => {
      if (currentResumeData) {
        downloadResumePdf(currentResumeData);
      }
    });
  });