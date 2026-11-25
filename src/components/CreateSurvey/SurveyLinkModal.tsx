
// @ts-nocheck
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { TestingType } from "@/lib/types";
import { Copy, ExternalLink, Download } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

interface SurveyLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  surveyLink: string;
  testingType?: TestingType;
  surveyId?: string;
}

const SurveyLinkModal: React.FC<SurveyLinkModalProps> = ({
  isOpen,
  onClose,
  projectName,
  surveyLink,
  testingType = "system",
  surveyId
}) => {
  const { toast } = useToast();
  
  const handleCopyLink = () => {
    navigator.clipboard.writeText(surveyLink);
    toast({
      title: "Link Copied",
      description: "Survey link copied to clipboard"
    });
  };
  
  const handleViewSurvey = () => {
    // Open survey in a new tab
    window.open(`/survey?type=${testingType}&name=${encodeURIComponent(projectName)}${surveyId ? `&id=${surveyId}` : ''}`, '_blank');
    onClose();
  };
  
  const handleDownloadQR = () => {
    const canvas = document.getElementById('survey-qr-code');
    if (canvas) {
      // Create a temporary canvas to convert SVG to PNG
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = 300; // Double size for better quality
      tempCanvas.height = 300;
      const ctx = tempCanvas.getContext('2d');
      
      if (ctx) {
        // Draw white background
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        // Create temporary image from SVG
        const img = new Image();
        const svgData = new XMLSerializer().serializeToString(canvas as any);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        
        img.onload = function() {
          // Draw the SVG image on canvas
          ctx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
          
          // Convert canvas to PNG
          const pngUrl = tempCanvas.toDataURL('image/png');
          
          // Create download link
          const downloadLink = document.createElement('a');
          downloadLink.href = pngUrl;
          downloadLink.download = `${projectName.replace(/\s+/g, '-').toLowerCase()}-survey-qr.png`;
          document.body.appendChild(downloadLink);
          downloadLink.click();
          document.body.removeChild(downloadLink);
          
          // Clean up
          URL.revokeObjectURL(url);
          
          toast({
            title: "QR Code Downloaded",
            description: "Survey QR code has been downloaded"
          });
        };
        
        img.src = url;
      }
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Survey Link</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center justify-center space-y-2 py-4">
          <div className="w-full text-center">
            <p className="mb-4 text-neutral-700">Your survey for <span className="font-semibold">{projectName}</span> has been created!</p>
            <p className="text-sm text-neutral-500 mb-6">Share this link with your test users to collect feedback</p>
          </div>
          
          {/* QR Code above Survey Link */}
          <div className="w-full flex flex-col items-center space-y-2">
            {/* QR Code */}
            <div className="flex flex-col items-center">
              <div className="bg-white p-1 rounded-md border border-gray-200 mb-2">
                <QRCodeSVG id="survey-qr-code" value={surveyLink} size={150} level="H" includeMargin={true} bgColor="#FFFFFF" fgColor="#000000" />
              </div>
              <Button variant="outline" size="sm" onClick={handleDownloadQR} className="mt-2 w-full">
                <Download className="h-4 w-4 mr-2" />
                Download QR
              </Button>
            </div>
            
            {/* Survey Link */}
            <div className="flex flex-col w-full">
              <p className="text-sm font-medium mb-2">Survey Link</p>
              <div className="relative flex items-center w-full mb-4">
                <input type="text" value={surveyLink} readOnly className="w-full pr-12 border border-gray-300 rounded-md py-2 px-3 text-sm" />
                <button onClick={handleCopyLink} className="absolute right-1 p-2 text-gray-500 hover:text-gray-700" aria-label="Copy link">
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              
              <Button className="w-full" onClick={handleViewSurvey}>
                <ExternalLink className="h-4 w-4 mr-2" />
                View Survey
              </Button>
            </div>
          </div>
          
          <Button variant="outline" className="w-full mt-4" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SurveyLinkModal;
