// @ts-nocheck

import React, { useRef, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";


interface NavDesktopLinksProps {
  dropdownOpen: boolean;
  setDropdownOpen: (open: boolean) => void;
}

interface ChapterData {
  id: string;
  name: string;
}

const NavDesktopLinks: React.FC<NavDesktopLinksProps> = ({ 
  dropdownOpen, 
  setDropdownOpen 
}) => {
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const [chapters, setChapters] = useState<ChapterData[]>([]);
  
  // Fetch chapters from database
  useEffect(() => {
    const fetchChapters = async () => {
      try {
        const { data, error } = await supabase
          .from('chapters')
          .select('id, name')
          .order('name');
          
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
  
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [setDropdownOpen]);
  
  const isActive = (path: string) => {
    return location.pathname === path;
  };
  
  return (
    <div className="hidden md:flex md:ml-10 space-x-8">
      <Link 
        to="/" 
        className={cn(
          "px-1 py-2 text-sm font-medium transition-colors duration-200 relative",
          isActive("/") 
            ? "text-[#1b65f8] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#1b65f8]" 
            : "text-neutral-600 hover:text-neutral-900"
        )}
      >
        Home
      </Link>
      
      {/* Chapter Metrics dropdown */}
      <div className="relative" ref={dropdownRef}>
        <button 
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className={cn(
            "px-1 py-2 text-sm font-medium transition-colors duration-200 flex items-center",
            isActive("/chapter") || location.pathname.includes("/chapter/")
              ? "text-[#1b65f8]" 
              : "text-neutral-600 hover:text-neutral-900"
          )}
        >
          Chapter Metrics
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            className={cn(
              "ml-1 h-4 w-4 transition-transform duration-200",
              dropdownOpen ? "transform rotate-180" : ""
            )} 
            viewBox="0 0 20 20" 
            fill="currentColor"
          >
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 011.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
        
        {/* Dropdown content */}
        {dropdownOpen && (
          <div className="absolute left-0 mt-1 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-20">
            <div className="py-1">
              {chapters
                .filter(ch => !ch.name.toLowerCase().includes('benchmark'))
                .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
                .map(chapter => (
                <Link
                  key={chapter.id}
                  to={`/chapter/${chapter.id}`}
                  className="block px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8] text-left"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  {chapter.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
      
      <Link 
        to="/surveys" 
        className={cn(
          "px-1 py-2 text-sm font-medium transition-colors duration-200 relative",
          isActive("/surveys") 
            ? "text-[#1b65f8] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#1b65f8]" 
            : "text-neutral-600 hover:text-neutral-900"
        )}
        onClick={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        Surveys
      </Link>
      
      <Link 
        to="/pulse-check" 
        className={cn(
          "px-1 py-2 text-sm font-medium transition-colors duration-200 relative",
          isActive("/pulse-check") 
            ? "text-[#1b65f8] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#1b65f8]" 
            : "text-neutral-600 hover:text-neutral-900"
        )}
        onClick={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        Pulse Check
      </Link>
      
      <Link 
        to="/manage-database" 
        className={cn(
          "px-1 py-2 text-sm font-medium transition-colors duration-200 relative",
          isActive("/manage-database") 
            ? "text-[#1b65f8] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#1b65f8]" 
            : "text-neutral-600 hover:text-neutral-900"
        )}
        onClick={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        Manage Database
      </Link>
    </div>
  );
};

export default NavDesktopLinks;
