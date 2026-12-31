import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../components/ui';

export const UnauthorizedPage: React.FC = () => (
  <div className="min-h-screen hero-grid-bg flex items-center justify-center p-6">
    <div className="enterprise-card max-w-md w-full p-8 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <h1 className="text-2xl font-display font-bold text-navy-900">Access Denied (403)</h1>
      <p className="text-sm text-slate-600">
        Your current role does not have permission to view this page. Backend APIs also enforce
        strict role-based authorization.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link to="/"><Button variant="outline">Home</Button></Link>
        <Link to="/login"><Button>Switch Account</Button></Link>
      </div>
    </div>
  </div>
);
