import React from "react";
interface SurveysHeaderProps {
  title: string;
  description: string;
}
const SurveysHeader: React.FC<SurveysHeaderProps> = ({
  title,
  description
}) => {
  return <div className="mb-6">
      <h1 className="mb-2 text-left font-semibold text-3xl">{title}</h1>
      <p className="text-gray-600 text-left">{description}</p>
    </div>;
};
export default SurveysHeader;