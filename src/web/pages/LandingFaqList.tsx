interface LandingFaqListProps {
  readonly faq: readonly (readonly [string, string])[];
  readonly microdataLanguage?: 'en' | 'ar';
  readonly className?: string;
  readonly itemClassName?: string;
}

export function LandingFaqList({ faq, microdataLanguage, className = 'bidi-faq-grid', itemClassName = 'bidi-faq-item' }: LandingFaqListProps) {
  const list = (
    <dl className={className}>
      {faq.map(([question, answer]) => (
        <div className={itemClassName} key={question} {...(microdataLanguage && {
          itemProp: 'mainEntity', itemScope: true, itemType: 'https://schema.org/Question',
        })}>
          <dt itemProp={microdataLanguage && 'name'}>{question}</dt>
          {microdataLanguage ? (
            <dd itemProp="acceptedAnswer" itemScope itemType="https://schema.org/Answer">
              <span itemProp="text">{answer}</span>
            </dd>
          ) : <dd>{answer}</dd>}
        </div>
      ))}
    </dl>
  );
  return microdataLanguage ? (
    <div itemScope itemType="https://schema.org/FAQPage">
      <meta itemProp="inLanguage" content={microdataLanguage} />
      {list}
    </div>
  ) : list;
}
