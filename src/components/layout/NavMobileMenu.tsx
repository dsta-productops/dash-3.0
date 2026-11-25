// @ts-nocheck

import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { LogOut, ExternalLink } from "lucide-react";
import CustomButton from "../ui/CustomButton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface ChapterData {
  id: string;
  name: string;
}
const NavMobileMenu = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [chapters, setChapters] = useState<ChapterData[]>([]);
  const {
    logout
  } = useAuth();

  // Fetch chapters from database
  useEffect(() => {
    const fetchChapters = async () => {
      try {
        const {
          data,
          error
        } = await supabase.from('chapters').select('id, name').order('name');
        if (error) {
          console.error('Error fetching chapters:', error);
          return;
        }
        if (data) {
          setChapters(data);
        }
      } catch (error) {
        console.error('Error fetching chapters:', error);
      }
    };
    fetchChapters();
  }, []);
  const isActive = (path: string) => {
    return location.pathname === path;
  };
  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  const handleSubmitFeedback = () => {
    window.open("https://even-mustang-b6e.notion.site/ebd/211687c2c7c980f685c0fc2441a8f1ad", "_blank");
  };
  return <div className="md:hidden bg-white border-t border-neutral-100 animate-slide-down z-20">
      <div className="px-2 pt-2 pb-3 space-y-1">
        <Link to="/" className={cn("block px-3 py-2 rounded-md text-base font-medium text-left", isActive("/") ? "bg-blue-50 text-[#1b65f8]" : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900")} onClick={() => {
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }}>
          Home
        </Link>
        
        {/* Mobile chapter metrics links */}
        <div className="px-3 py-2 text-base font-medium text-neutral-700 text-left">
          Chapter Metrics
        </div>
        <div className="pl-6 space-y-1 border-l-2 border-neutral-100 ml-3">
          {chapters
            .filter(ch => !ch.name.toLowerCase().includes('benchmark'))
            .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
            .map(chapter => <Link key={chapter.id} to={`/chapter/${chapter.id}`} className="block px-3 py-2 rounded-md text-sm font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 text-left" onClick={() => {
          window.scrollTo({
            top: 0,
            behavior: 'smooth'
          });
        }}>
              {chapter.name}
            </Link>)}
        </div>
        
        <Link to="/surveys" className={cn("block px-3 py-2 rounded-md text-base font-medium text-left", isActive("/surveys") ? "bg-blue-50 text-[#1b65f8]" : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900")} onClick={() => {
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }}>
          Surveys
        </Link>
        
        <Link to="/pulse-check" className={cn("block px-3 py-2 rounded-md text-base font-medium text-left", isActive("/pulse-check") ? "bg-blue-50 text-[#1b65f8]" : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900")} onClick={() => {
          window.scrollTo({
            top: 0,
            behavior: 'smooth'
          });
        }}>
          Pulse Check
        </Link>
        
        <Link to="/manage-database" className={cn("block px-3 py-2 rounded-md text-base font-medium text-left", isActive("/manage-database") ? "bg-blue-50 text-[#1b65f8]" : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900")} onClick={() => {
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }}>
          Manage Database
        </Link>
        
        <div className="pt-2 space-y-2">
          <Link to="/create-survey" className="block w-full" onClick={() => {
          window.scrollTo({
            top: 0,
            behavior: 'smooth'
          });
        }}>
            <CustomButton variant="primary" fullWidth className="text-center">
              + Create Test Session
            </CustomButton>
          </Link>
          
          {/* Profile Menu Items */}
          <div className="border-t border-gray-200 pt-2">
            
            
            <CustomButton variant="text" icon={<ExternalLink className="h-4 w-4" />} onClick={handleSubmitFeedback} className="text-gray-600 hover:bg-gray-100 w-full justify-start">
              Submit Feedback
            </CustomButton>
          </div>
          
          {/* Logout Button */}
          <CustomButton variant="outline" icon={<LogOut className="h-4 w-4" />} onClick={handleLogout} fullWidth className="text-red-600 hover:text-red-600 border-none hover:bg-red-50 w-full justify-start text-center">
            Logout
          </CustomButton>
        </div>
      </div>
    </div>;
};
export default NavMobileMenu;