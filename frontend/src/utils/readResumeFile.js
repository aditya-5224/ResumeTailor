import mammoth from 'mammoth/mammoth.browser';

/**
 * Reads an uploaded resume into text for the AI.
 * .docx is converted to Markdown (not raw text) so hyperlinks such as LinkedIn/GitHub URLs
 * and bullet structure survive. .txt/.md are read as-is.
 */
export async function readResumeFile(file) {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt') || name.endsWith('.md')) {
    return (await file.text()).trim();
  }

  if (name.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    let text = '';
    try {
      const result = await mammoth.convertToMarkdown({ arrayBuffer });
      text = (result.value || '').replace(/\\([_*#\-.()[\]])/g, '$1');
    } catch (error) {
      const result = await mammoth.extractRawText({ arrayBuffer });
      text = result.value || '';
    }
    return text.replace(/\n{3,}/g, '\n\n').trim();
  }

  throw new Error('Unsupported file type. Please upload a .docx (or .txt) file.');
}
