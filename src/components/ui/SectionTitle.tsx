
import React from 'react';

interface SectionTitleProps {
  title: string;
}

const SectionTitle: React.FC<SectionTitleProps> = ({ title }) => {
  return (
    <h2 className="text-xl font-semibold text-neutral-900 mb-4 text-left">{title}</h2>
  );
};

export default SectionTitle;
