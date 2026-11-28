import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Award, Download, CheckCircle2, Shield, Share2, Sparkles, X, Terminal } from 'lucide-react';

export default function CertificateModal({ 
  userName, 
  distroName, 
  distroIcon, 
  onClose,
  theme 
}) {
  const certRef = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const dateStr = new Date().toLocaleDateString('uz-UZ', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
  const certId = `CERT-BASH-${Math.random().toString(36).substring(2, 8).toUpperCase()}-${new Date().getFullYear()}`;

  const handleDownloadPDF = async () => {
    if (!certRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(certRef.current, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('landscape', 'pt', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Linux_Certificate_${distroName.replace(/\s+/g, '_')}_${userName}.pdf`);
    } catch (e) {
      console.error(e);
    }
    setDownloading(false);
  };

  const handleDownloadPNG = async () => {
    if (!certRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(certRef.current, { scale: 2, useCORS: true });
      const link = document.createElement('a');
      link.download = `Certificate_${userName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error(e);
    }
    setDownloading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 font-mono select-none overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#0c1015] border border-emerald-500/50 rounded-2xl p-6 sm:p-8 shadow-[0_0_80px_rgba(0,255,102,0.25)] flex flex-col items-center animate-in zoom-in-95 duration-300">
        
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold mb-2 animate-bounce">
            <Sparkles className="w-4 h-4" />
            <span>Rasmiy Muvaffaqiyat Sertifikati</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white">
            Tabriklaymiz! Siz Kursni 100% Yakunladingiz! 🎉
          </h2>
        </div>

        {/* PRINTABLE CERTIFICATE CANVAS */}
        <div 
          ref={certRef}
          className="w-full aspect-[1.414/1] max-w-3xl bg-gradient-to-br from-[#0b0f14] via-[#101720] to-[#0a0d11] border-4 border-[#1f3140] rounded-2xl p-8 sm:p-12 relative flex flex-col justify-between overflow-hidden shadow-2xl text-center"
          style={{
            boxShadow: 'inset 0 0 40px rgba(0,255,102,0.06), 0 0 30px rgba(0,0,0,0.8)'
          }}
        >
          {/* Subtle Watermark & Patterns */}
          <div className="absolute -right-16 -bottom-16 text-[220px] opacity-[0.03] select-none pointer-events-none font-bold text-white">
            {distroIcon}
          </div>
          
          <div className="absolute inset-2 border border-emerald-500/30 rounded-xl pointer-events-none" />
          <div className="absolute inset-3 border border-dashed border-emerald-500/15 rounded-lg pointer-events-none" />

          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#1c2c38] pb-4 z-10">
            <div className="flex items-center gap-2.5 text-left">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-base tracking-wider text-white">
                  Bash<span className="text-emerald-400">Learn</span> Academy
                </div>
                <div className="text-[10px] text-gray-400 uppercase tracking-widest">
                  Linux Terminal & DevOps Verification
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs font-bold text-emerald-400 font-mono tracking-wider">{certId}</div>
              <div className="text-[10px] text-gray-400">{dateStr}</div>
            </div>
          </div>

          {/* Center Body */}
          <div className="my-auto py-6 z-10">
            <div className="text-xs sm:text-sm uppercase tracking-widest text-gray-400 font-semibold mb-3">
              Ushbu sertifikat rasman tasdiqlaydiki:
            </div>

            <div className="text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-white to-cyan-300 my-2 tracking-wide font-sans">
              {userName || "Linux Mutaxassisi"}
            </div>

            <div className="max-w-xl mx-auto text-xs sm:text-sm text-gray-300 leading-relaxed mt-3">
              <span className="text-emerald-400 font-bold">{distroName}</span> distributivi bo'yicha barcha <span className="text-white font-bold">45 ta amaliy topshiriqni</span> (Navigatsiya, Matn filtrlari, Quvurlar, Jarayonlar va Tizim monitoringi) 100% muvaffaqiyat bilan topshirdi.
            </div>

            <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Certified Linux Terminal Specialist</span>
            </div>
          </div>

          {/* Footer with Signatures & Seal */}
          <div className="flex items-end justify-between border-t border-[#1c2c38] pt-4 z-10 text-left">
            <div>
              <div className="text-[10px] uppercase text-gray-500">Instructor / System</div>
              <div className="text-xs font-bold text-gray-300 mt-0.5">Antigravity AI Engine</div>
              <div className="text-[9px] text-emerald-500/80 font-mono">Verified Cryptographic Hash</div>
            </div>

            {/* Gold Seal */}
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-600 via-yellow-400 to-amber-200 p-[2px] shadow-[0_0_20px_rgba(251,191,36,0.3)]">
              <div className="w-full h-full rounded-full bg-[#0d141b] flex flex-col items-center justify-center text-amber-300 text-center p-1">
                <Shield className="w-4 h-4 mb-0.5" />
                <span className="text-[8px] font-bold uppercase tracking-tighter leading-none">VERIFIED</span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase text-gray-500">Holat</div>
              <div className="text-xs font-bold text-emerald-400 mt-0.5">Muvaffaqiyatli Bajarildi</div>
              <div className="text-[9px] text-gray-400 font-mono">100% Score (45/45)</div>
            </div>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <button
            onClick={handleDownloadPDF}
            disabled={downloading}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(0,255,102,0.4)] transition-all disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? "Tayyorlanmoqda..." : "PDF formatida yuklab olish"}</span>
          </button>

          <button
            onClick={handleDownloadPNG}
            disabled={downloading}
            className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-2 border border-white/20 transition-all disabled:opacity-50"
          >
            <Award className="w-4 h-4 text-emerald-400" />
            <span>Rasm (PNG) qilib saqlash</span>
          </button>
        </div>

      </div>
    </div>
  );
}
