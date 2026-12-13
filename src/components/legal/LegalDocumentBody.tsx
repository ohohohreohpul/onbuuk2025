import { Fragment } from 'react';
import { parseLegalMarkup } from '../../lib/legal/legalMarkup';

/** Renders a legal text as headings and paragraphs (React elements only, no HTML injection). */
export default function LegalDocumentBody({ text }: { text: string }) {
  const blocks = parseLegalMarkup(text);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-stone-700">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return index === 0
            ? <h1 key={index} className="pb-2 text-2xl font-semibold tracking-tight text-[#1A1714]">{block.text}</h1>
            : <h2 key={index} className="pt-4 text-base font-semibold text-[#1A1714]">{block.text}</h2>;
        }
        return (
          <p key={index} className="break-words">
            {block.lines.map((line, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
