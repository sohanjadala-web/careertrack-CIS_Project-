import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '../components/ui';

export const NotFoundPage: React.FC = () => (
  <div className="min-h-screen hero-grid-bg flex items-center justify-center p-6">
    <div className="enterprise-card max-w-md w-full p-8 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-royal-50 text-royal-600 flex items-center justify-center mx-auto">
        <Compass className="w-7 h-7" />
      </div>
      <h1 className="text-2xl font-display font-bold text-navy-900">Page Not Found (404)</h1>
      <p className="text-sm text-slate-600">
        The page you are looking for doesn’t exist or may have been moved.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link to="/"><Button>Back to CareerTrack</Button></Link>
      </div>
    </div>
  </div>
);
