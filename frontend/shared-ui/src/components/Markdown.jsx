import React from 'react';
import ReactMarkdown from 'react-markdown';

/**
 * Renders user-written markdown (forum posts, announcements, lessons).
 * react-markdown does not render raw HTML, so this is safe for untrusted text.
 * Links open in a new tab without access to this window.
 */
export function Markdown({ children, className = '' }) {
  return (
    <div className={`markdown text-sm leading-6 text-[var(--text)] ${className}`}>
      <ReactMarkdown
        components={{
          a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-[var(--brand)] underline" />,
          h1: ({ node, ...props }) => <h3 {...props} className="mt-4 text-lg font-semibold" />,
          h2: ({ node, ...props }) => <h4 {...props} className="mt-4 text-base font-semibold" />,
          h3: ({ node, ...props }) => <h5 {...props} className="mt-3 font-semibold" />,
          ul: ({ node, ...props }) => <ul {...props} className="my-2 list-disc pl-6" />,
          ol: ({ node, ...props }) => <ol {...props} className="my-2 list-decimal pl-6" />,
          p: ({ node, ...props }) => <p {...props} className="my-2" />,
          code: ({ node, ...props }) => <code {...props} className="rounded bg-[var(--surface-soft)] px-1 py-0.5 text-[0.85em]" />,
          pre: ({ node, ...props }) => <pre {...props} className="my-2 overflow-x-auto rounded-xl bg-[var(--surface-soft)] p-3" />,
          blockquote: ({ node, ...props }) => <blockquote {...props} className="my-2 border-l-4 border-[var(--border)] pl-3 text-[var(--text-muted)]" />,
          img: ({ node, ...props }) => <img {...props} alt={props.alt || ''} className="my-2 max-w-full rounded-xl" loading="lazy" />,
        }}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
