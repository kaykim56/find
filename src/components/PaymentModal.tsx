"use client";

import { useState } from "react";

interface PaymentModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function PaymentModal({ onClose, onSuccess }: PaymentModalProps) {
  const [processing, setProcessing] = useState(false);

  const handlePayment = () => {
    setProcessing(true);
    // 데모: 2초 후 결제 성공 처리
    setTimeout(() => {
      setProcessing(false);
      onSuccess();
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-card-bg border border-card-border rounded-2xl p-6 w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold gradient-text">
            프리미엄 리포트 잠금 해제
          </h2>
          <button
            onClick={onClose}
            className="text-foreground/30 hover:text-foreground/60 text-xl"
          >
            &times;
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-success">&#10003;</span>
            <span className="text-foreground/70">
              2~10순위 매칭 공고 상세 정보
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-success">&#10003;</span>
            <span className="text-foreground/70">
              각 공고별 연봉 점프 가능성 분석
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-success">&#10003;</span>
            <span className="text-foreground/70">
              부족 스킬 & 맞춤 강의 추천
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-success">&#10003;</span>
            <span className="text-foreground/70">
              지원 가이드 & 이력서 팁
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-accent/5 border border-accent/20 text-center">
          <div className="text-3xl font-extrabold text-foreground/90">
            9,900<span className="text-base font-normal text-foreground/40">원</span>
          </div>
          <p className="text-xs text-foreground/40 mt-1">
            1회 결제 (구독 아님)
          </p>
        </div>

        <button
          onClick={handlePayment}
          disabled={processing}
          className="w-full py-3.5 rounded-xl glow-btn text-white font-bold disabled:opacity-50"
        >
          {processing ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              결제 처리 중...
            </span>
          ) : (
            "결제하고 전체 리포트 보기"
          )}
        </button>

        <p className="text-center text-xs text-foreground/20">
          * 데모 버전: 실제 결제가 이루어지지 않습니다
        </p>
      </div>
    </div>
  );
}
