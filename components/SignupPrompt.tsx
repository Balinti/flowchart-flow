"use client";

import Link from "next/link";
import { recordPromptShown } from "@/lib/storage/anon";
import { useEffect } from "react";

interface SignupPromptProps {
  onClose: () => void;
}

export function SignupPrompt({ onClose }: SignupPromptProps) {
  useEffect(() => {
    recordPromptShown();
  }, []);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">
            Save your progress
          </h2>
          <p className="mt-2 text-gray-600">
            Create a free account to keep your workflows safe and access them from anywhere.
          </p>
        </div>

        <div className="space-y-3">
          <Link
            href="/auth/sign-up"
            className="block w-full text-center py-3 px-4 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
          >
            Create free account
          </Link>
          <button
            onClick={onClose}
            className="block w-full text-center py-3 px-4 text-gray-600 hover:text-gray-900 transition-colors"
          >
            Continue without saving
          </button>
        </div>

        <p className="mt-4 text-center text-sm text-gray-500">
          Your local data will be migrated to your account
        </p>
      </div>
    </div>
  );
}
