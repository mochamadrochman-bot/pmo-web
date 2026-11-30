import React from 'react';
import { Sequence, staticFile, useVideoConfig } from 'remotion';
import { Audio } from '@remotion/media';
import { Device3DFrame, ExecutiveBackdrop } from './components/Device3DFrame';
import senaTimes from './sena-times.json';
import { TitleIntroScene } from './scenes/TitleIntroScene';
import { MobileSplitScene } from './scenes/MobileSplitScene';
import { ClosingScene } from './scenes/ClosingScene';

export type PmoPresentationProps = {
  externalCctvFile?: string;
};

// Total durasi (frame @30fps) dipakai Root.tsx. Ubah juga bila durasi babak di bawah diubah.
// 01 570 + 02 450 + 03 750 + 04 360 + 05 600 + 06 525+210 + 07 390 + 08 405+375
export const TOTAL_FRAMES = 4635;

export const PmoPresentation: React.FC<PmoPresentationProps> = ({
  externalCctvFile,
}) => {
  const { fps } = useVideoConfig();

  // Timeline offsets in frames (30 fps), synced to VO audio & post-loading video segments
  const s1Start = 0;
  const s1Dur = 19 * fps; // 570: Intro Morning Friction (VO ~18.1s)

  const s2Start = s1Start + s1Dur;
  const s2Dur = 15 * fps; // 450: Reveal Portal -> Executive (VO ~14.0s)

  const s3Start = s2Start + s2Dur;
  const s3Sub = 5 * fps; // 150 frame (5 dtk) per sub-menu EPCC & Master Schedule
  const s3Dur = s3Sub * 5; // 750 (25 dtk): E, P, C, Comm, Master Schedule

  const s4Start = s3Start + s3Dur;
  const s4Dur = 12 * fps; // 360: Management & Monthly Report

  const s5Start = s4Start + s4Dur;
  const s5Sub = 10 * fps; // 300: Galeri 10 dtk, lalu 3D 10 dtk
  const s5Dur = s5Sub * 2; // 600

  const s6Start = s5Start + s5Dur;
  const s6SenaDur = Math.round(17.5 * fps); // 525: kursor ke Sena -> ketik pertanyaan -> jawaban (footage/Sena.mp4)
  const s6SpotDur = 7 * fps; // 210: Spotlight Lobby (trimmed past loading)
  const s6Dur = s6SenaDur + s6SpotDur; // 600 (20s)

  const s7Start = s6Start + s6Dur;
  const s7Dur = 13 * fps; // 390: Governance & Arsip (trimmed past loading)

  const s8Start = s7Start + s7Dur;
  const s8MobileDur = Math.round(13.5 * fps); // 405: Dual Mobile Split + selesai VO-08 sebelum Sena bicara
  const s8CloseDur = Math.round(12.5 * fps); // 375: video Sena 02 layar penuh (10 dtk) + logo PMO tanpa tagline

  return (
    <div style={{ flex: 1, position: 'relative', background: '#040d18' }}>
      {/* Latar tetap di bawah semua babak, supaya perpindahan scene tidak berkedip hitam */}
      <ExecutiveBackdrop />
      {/* Babak 1: The Morning Friction */}
      <Sequence name="01. Morning Friction" from={s1Start} durationInFrames={s1Dur}>
        <TitleIntroScene />
        <Audio src={staticFile('audio/vo-01-intro.mp3')} />
      </Sequence>

      {/* Babak 2: The Reveal (Portal & Executive Dashboard, no cropping zoom) */}
      <Sequence name="02. Portal & Executive Reveal" from={s2Start} durationInFrames={s2Dur}>
        <Device3DFrame
          clipSrc="clips/clip1-portal-executive.webm"
          eyebrow="Single Source of Truth"
          title="Portal Proyek & Executive Dashboard"
          subtitle="Pantau realisasi, deviasi, dan kesehatan seluruh portofolio dalam satu layar"
          urlLabel="pmopetrokimia.tech/app?page=executive"
          segments={[
            { from: 2, dur: 7 }, // Portal: hero lalu ringkasan proyek
            { from: 13.2, dur: 8 }, // Monthly Executive Review (melewati layar loading 9-13 dtk)
          ]}
        />
        <Audio src={staticFile('audio/vo-02-reveal.mp3')} />
      </Sequence>

      {/* Babak 3A: EPCC Control (E, P, C, Comm) & Master Schedule */}
      <Sequence name="03a. EPCC Engineering" from={s3Start} durationInFrames={s3Sub}>
        <Device3DFrame
          clipSrc="clips/clip2a-epcc-engineering.webm"
          eyebrow="EPCC Control • Engineering"
          title="Progres Disiplin Engineering"
          subtitle="Proyek: Tangki Asam Sulfat 2x20.000 Ton"
          urlLabel="pmopetrokimia.tech/app?page=engineering"
          // lewati layar loading saat halaman dimuat ulang (±dtk 5-7 di klip)
          segments={[{ from: 2.2, dur: 2.3, rate: 1.1 }, { from: 6.0, dur: 2.7, rate: 1.3 }]}
        />
      </Sequence>
      <Sequence name="03b. EPCC Procurement" from={s3Start + s3Sub} durationInFrames={s3Sub}>
        <Device3DFrame
          clipSrc="clips/clip2b-epcc-procurement.webm"
          eyebrow="EPCC Control • Procurement"
          title="Progres Disiplin Procurement"
          subtitle="Proyek: Tangki Asam Sulfat 2x20.000 Ton"
          urlLabel="pmopetrokimia.tech/app?page=procurement"
          // lewati layar loading saat halaman dimuat ulang (±dtk 5-7 di klip)
          segments={[{ from: 2.0, dur: 2.5, rate: 1.3 }, { from: 7.5, dur: 2.5, rate: 1.6 }]}
        />
      </Sequence>
      <Sequence name="03c. EPCC Construction" from={s3Start + s3Sub * 2} durationInFrames={s3Sub}>
        <Device3DFrame
          clipSrc="clips/clip2c-epcc-construction.webm"
          eyebrow="EPCC Control • Construction"
          title="Progres Disiplin Construction"
          subtitle="Proyek: Tangki Asam Sulfat 2x20.000 Ton"
          urlLabel="pmopetrokimia.tech/app?page=construction"
          // lewati layar loading saat halaman dimuat ulang (±dtk 5-7 di klip)
          segments={[{ from: 2.0, dur: 2.5, rate: 1.6 }, { from: 8.0, dur: 2.5, rate: 1.6 }]}
        />
      </Sequence>
      <Sequence name="03d. EPCC Commissioning" from={s3Start + s3Sub * 3} durationInFrames={s3Sub}>
        <Device3DFrame
          clipSrc="clips/clip2d-epcc-commissioning.webm"
          eyebrow="EPCC Control • Commissioning"
          title="Progres Disiplin Commissioning"
          subtitle="Proyek: Tangki Asam Sulfat 2x20.000 Ton"
          urlLabel="pmopetrokimia.tech/app?page=commissioning"
          // lewati layar loading saat halaman dimuat ulang (±dtk 5-7 di klip)
          segments={[{ from: 2.0, dur: 2.4, rate: 1.4 }, { from: 7.0, dur: 2.6, rate: 1.6 }]}
        />
      </Sequence>
      <Sequence name="03e. Master Schedule" from={s3Start + s3Sub * 4} durationInFrames={s3Sub}>
        <Device3DFrame
          clipSrc="clips/clip2e-master-schedule.webm"
          eyebrow="Master Schedule"
          title="Jadwal Induk & Realisasi Monitoring"
          subtitle="Proyek: Tangki Asam Sulfat 2x20.000 Ton"
          urlLabel="pmopetrokimia.tech/app?page=master"
          playbackRate={1.3}
          startFrom={2 * fps}
        />
      </Sequence>
      <Sequence name="Audio 03 EPCC" from={s3Start} durationInFrames={s3Dur}>
        <Audio src={staticFile('audio/vo-03-epcc.mp3')} />
      </Sequence>

      {/* Babak 3B: Laporan Weekly (PDF sudah terload) & Presentasi Weekly Progress */}
      <Sequence name="04. Laporan Weekly & Presentasi" from={s4Start} durationInFrames={s4Dur}>
        <Device3DFrame
          clipSrc="clips/clip3-reports.webm"
          eyebrow="Automated Reporting"
          title="Laporan Weekly PDF & Mode Presentasi"
          subtitle="Rekap mingguan & presentasi progres otomatis siap rapat pimpinan"
          urlLabel="pmopetrokimia.tech/app?page=weeklyprint"
          segments={[
            { from: 15, dur: 6, rate: 1.25 }, // PDF Laporan Weekly sudah tampil + digulir (melewati loading 11-14 dtk)
            { from: 24, dur: 6, rate: 1.0 }, // Weekly Progress mode presentasi
          ]}
        />
        <Audio src={staticFile('audio/vo-04-reports.mp3')} />
      </Sequence>

      {/* Babak 3C: Galeri Foto Penuh (5s) + Model 3D Tangki Layar Penuh & Zoom (5s) */}
      <Sequence name="05a. Galeri Foto Lapangan" from={s5Start} durationInFrames={s5Sub}>
        <Device3DFrame
          clipSrc="clips/clip4b-gallery.webm"
          eyebrow="Visual Verification • Galeri"
          title="Galeri Dokumentasi Foto Lapangan"
          subtitle="Rekam jejak visual progres fisik proyek tersimpan rapi"
          urlLabel="pmopetrokimia.tech/app?page=executive"
          playbackRate={0.85} // 8,5 dtk foto galeri (klip habis di 26,8 dtk) direntang jadi 10 dtk
          startFrom={Math.round(18.3 * fps)}
          zoomSteps={[
            { atSec: 0, scale: 1.0, originX: 50, originY: 40 },
            { atSec: 10, scale: 1.12, originX: 50, originY: 40 },
          ]}
        />
      </Sequence>
      <Sequence name="05b. Model 3D Tangki" from={s5Start + s5Sub} durationInFrames={s5Sub}>
        <Device3DFrame
          clipSrc={externalCctvFile || 'clips/clip4-visual-3d.webm'}
          eyebrow="Visual Verification • 3D"
          title={externalCctvFile ? 'Live View CCTV Lapangan' : 'Model 3D Tangki Asam Sulfat'}
          subtitle="Visualisasi model 3D interaktif langsung di dalam browser"
          urlLabel="pmopetrokimia.tech/app?page=visual3d"
          playbackRate={1.0}
          startFrom={0}
          // Klip 3D: model di jendela (17,6-21,8 dtk) lalu layar penuh (24-29,8 dtk)
          segments={externalCctvFile ? undefined : [{ from: 17.6, dur: 4.2 }, { from: 24.0, dur: 5.8 }]}
          zoomSteps={
            externalCctvFile
              ? undefined
              : [
                  { atSec: 0, scale: 1.0, originX: 45, originY: 50 },
                  { atSec: 4.0, scale: 1.18, originX: 45, originY: 50 },
                  { atSec: 4.25, scale: 1.0, originX: 52, originY: 50 },
                  { atSec: 10, scale: 1.3, originX: 52, originY: 50 },
                ]
          }
        />
      </Sequence>
      <Sequence name="Audio 05 Visual & 3D" from={s5Start} durationInFrames={s5Dur}>
        <Audio src={staticFile('audio/vo-05-visual-3d.mp3')} />
      </Sequence>

      {/* Babak 3D: AI Sena (speed up 1.8x agar ketikan & jawaban penuh tampil) & Spotlight Lobby (skip 15s awal) */}
      <Sequence name="06a. AI Assistant Sena" from={s6Start} durationInFrames={s6SenaDur}>
        <Device3DFrame
          clipSrc="media/sena-demo.mp4"
          eyebrow="AI Assistant • Sena"
          title="Tanya Jawab Data Proyek Secara Instan"
          subtitle="Sena merangkum progres & deviasi proyek langsung dari data terbaru"
          urlLabel="pmopetrokimia.tech/app?page=executive"
          // Sumber: footage/Sena.mp4 (1920x1080). Detik sumber: kursor 0-2, ketik 4-14,5, jawaban 30,8-40
          segments={[
            { from: 0, dur: 3.0, rate: 1.0 }, // kursor menuju tombol Sena, panel terbuka
            { from: 4.0, dur: 5.0, rate: 2.1 }, // pertanyaan diketik (dipercepat)
            { from: 30.8, dur: 9.5, rate: 0.97 }, // jawaban tampil lalu digulir
          ]}
          zoomSteps={[
            { atSec: 0, scale: 1.0, originX: 50, originY: 50 },
            { atSec: 0.5, scale: 1.0, originX: 98, originY: 95 },
            { atSec: 1.5, scale: 2.4, originX: 98, originY: 95 }, // kursor mendekati tombol Sena
            { atSec: 2.6, scale: 2.4, originX: 98, originY: 95 },
            { atSec: 3.4, scale: 2.2, originX: 100, originY: 91 }, // kotak tanya: pertanyaan diketik
            { atSec: 7.8, scale: 2.2, originX: 100, originY: 91 },
            { atSec: 8.4, scale: 1.3, originX: 100, originY: 40 },
            { atSec: 9.2, scale: 1.8, originX: 100, originY: 30 }, // jawaban muncul
            { atSec: 12.5, scale: 1.8, originX: 100, originY: 30 },
            { atSec: 16.5, scale: 1.8, originX: 100, originY: 70 }, // ikuti jawaban yang digulir
          ]}
        />
        <Audio src={staticFile('audio/vo-06a-sena.mp3')} />
      </Sequence>
      <Sequence name="06b. Spotlight Lobby" from={s6Start + s6SenaDur} durationInFrames={s6SpotDur}>
        <Device3DFrame
          clipSrc="clips/clip8-spotlight.webm"
          eyebrow="Executive Display"
          title="Spotlight Lobby TV"
          subtitle="Pemantauan ringkas di layar besar ruang pimpinan & lobby"
          urlLabel="pmopetrokimia.tech/app?page=spotlight"
          playbackRate={1.0}
          startFrom={Math.round(39.5 * fps)}
        />
        <Audio src={staticFile('audio/vo-06b-spotlight.mp3')} />
      </Sequence>

      {/* Babak 4: Governance & Arsip (trimmed past initial loading) */}
      <Sequence name="07. Governance & Arsip" from={s7Start} durationInFrames={s7Dur}>
        <Device3DFrame
          clipSrc="clips/clip5-governance.webm"
          eyebrow="Tata Kelola & Keamanan"
          title="Hak Akses Terpisah & Arsip Terpusat"
          subtitle="Kontraktor, PIC PMO, hingga Direksi dalam database terintegrasi"
          urlLabel="pmopetrokimia.tech/arsip"
          playbackRate={1.0}
          startFrom={4 * fps}
          // Halaman Kelola Akun tampil mulai dtk 8 scene: sorot peran Admin lalu Input/PIC.
          // Viewer & Kontraktor menyusul setelah clip5 direkam ulang (daftar akun digulir).
          zoomSteps={[
            { atSec: 0, scale: 1.0, originX: 50, originY: 50 },
            { atSec: 8.2, scale: 1.0, originX: 30, originY: 55 },
            { atSec: 9.0, scale: 1.9, originX: 30, originY: 55 }, // Admin
            { atSec: 10.4, scale: 1.9, originX: 30, originY: 55 },
            { atSec: 11.2, scale: 1.9, originX: 30, originY: 88 }, // Input / PIC
            { atSec: 12.4, scale: 1.9, originX: 30, originY: 88 },
            { atSec: 13, scale: 1.0, originX: 50, originY: 50 },
          ]}
        />
        <Audio src={staticFile('audio/vo-07-governance.mp3')} />
      </Sequence>

      {/* Babak 5: Dual Mobile Split (Portal -> Executive Monthly) + Sena Closing (bersuara) */}
      <Sequence name="08a. Mobile Executive Monthly" from={s8Start} durationInFrames={s8MobileDur}>
        <MobileSplitScene />
        <Audio src={staticFile('audio/vo-08-mobile-closing.mp3')} />
      </Sequence>
      <Sequence name="08b. Closing" from={s8Start + s8MobileDur} durationInFrames={s8CloseDur}>
        <ClosingScene />
      </Sequence>
    </div>
  );
};
