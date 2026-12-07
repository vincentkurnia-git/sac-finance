import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { DashboardSummary } from '../../src/types/finance.ts';
import { formatRupiahServer } from '../calculationEngine.ts';

function buildDeterministicFallbackAnswer(question: string, summary: DashboardSummary): string {
  const q = question.toLowerCase();
  const ov = summary.overview;
  const topCat = summary.spendingAnalysis.categories[0];
  const topMerchant = summary.spendingAnalysis.highestSpendMerchants[0];
  const topIncrease = summary.insights.topIncreases[0];
  const topRec = summary.insights.recommendations[0];

  if (ov.totalExpenses === 0 && ov.totalIncome === 0) {
    return 'Saat ini belum ada transaksi tercatat pada bulan yang dipilih. Silakan tambahkan transaksi pertama atau impor data CSV/Excel agar saya dapat menganalisis kondisi keuangan Anda berdasarkan data nyata.';
  }

  if (q.includes('kopi')) {
    const coffeeHabit = summary.insights.habits.find((h) => h.id === 'hab-coffee');
    if (coffeeHabit) {
      return `Berdasarkan data transaksi bulan ${summary.selectedMonth}, ${coffeeHabit.detail} Anda bisa menekan pengeluaran kopi dengan menyeduh sendiri beberapa hari dalam seminggu.`;
    }
    return `Belum ditemukan pola pengeluaran kopi berulang pada bulan ${summary.selectedMonth}.`;
  }

  if (q.includes('meningkat') || q.includes('naik') || q.includes('boros')) {
    if (topIncrease) {
      return `Pengeluaran Anda bulan ini tercatat ${formatRupiahServer(ov.totalExpenses)} (${ov.comparison.comparisonLabel}). Kategori dengan kenaikan terbesar adalah ${topIncrease.category}, yaitu naik ${formatRupiahServer(topIncrease.difference)} dibanding periode setara bulan lalu. ${topRec ? `Saran praktis: ${topRec.recommendation} (perkiraan penghematan ${formatRupiahServer(topRec.potentialSavingsMonthly)}/bulan).` : ''}`;
    }
    return `Total pengeluaran bulan ini adalah ${formatRupiahServer(ov.totalExpenses)} dibanding ${formatRupiahServer(ov.comparison.previousSpent)} pada periode yang sama bulan lalu.`;
  }

  if (q.includes('kategori') || q.includes('habis')) {
    if (!topCat) return 'Belum ada pengeluaran kategori yang tercatat bulan ini.';
    const top3 = summary.spendingAnalysis.categories
      .slice(0, 3)
      .map((c) => `${c.category} (${formatRupiahServer(c.totalSpent)} / ${c.percentage.toFixed(1).replace('.', ',')}%)`)
      .join(', ');
    return `Kategori yang paling banyak menyerap pengeluaran Anda bulan ini adalah ${topCat.category} sebesar ${formatRupiahServer(topCat.totalSpent)} (${topCat.percentage.toFixed(1).replace('.', ',')}% dari total pengeluaran). Tiga besar kategori saat ini: ${top3}.`;
  }

  if (q.includes('merchant') || q.includes('toko')) {
    if (!topMerchant) return 'Belum ada data merchant pada bulan ini.';
    return `Merchant dengan total pengeluaran terbesar bulan ini adalah ${topMerchant.merchant} sebesar ${formatRupiahServer(topMerchant.totalSpent)} dari ${topMerchant.count} transaksi (rata-rata ${formatRupiahServer(topMerchant.averageSpent)} per transaksi).`;
  }

  if (q.includes('hemat') || q.includes('menghemat')) {
    const totalFlex = summary.needsVsWants.flexibleTotal;
    if (summary.insights.recommendations.length > 0) {
      const list = summary.insights.recommendations
        .slice(0, 2)
        .map((r) => `- ${r.recommendation} (perkiraan penghematan ${formatRupiahServer(r.potentialSavingsMonthly)}/bulan)`)
        .join('\n');
      return `Berdasarkan catatan transaksi bulan ini, terdapat pengeluaran fleksibel sebesar ${formatRupiahServer(totalFlex)} yang bisa dikendalikan. Langkah paling realistis:\n${list}`;
    }
    return `Total pengeluaran keinginan/fleksibel Anda bulan ini adalah ${formatRupiahServer(totalFlex)}. Mengurangi pos ini sebesar 20% berpotensi menghemat sekitar ${formatRupiahServer(totalFlex * 0.2)} per bulan.`;
  }

  if (q.includes('tabungan') || q.includes('target') || q.includes('sisih')) {
    if (summary.goals.length === 0) {
      return 'Anda belum memiliki target tabungan. Buat target tabungan pertama di menu Target Tabungan agar saya bisa menghitung nominal bulanan yang perlu disisihkan.';
    }
    const g = summary.goals[0];
    return `Untuk target "${g.name}" (kurang ${formatRupiahServer(g.remainingAmount)} dalam ${g.monthsRemaining} bulan), Anda perlu menyisihkan sekitar ${formatRupiahServer(g.monthlyContributionTarget)} per bulan. Arus uang bersih bulan ini saat ini adalah ${formatRupiahServer(ov.netCashFlow)}.`;
  }

  if (q.includes('membaik') || q.includes('kondisi') || q.includes('skor')) {
    if (!summary.healthScore.hasEnoughData) {
      return 'Data transaksi belum cukup untuk menyimpulkan tren kesehatan keuangan Anda secara objektif.';
    }
    return `Skor Kesehatan Keuangan Anda saat ini ${summary.healthScore.overallScore}/100 (${summary.healthScore.label}). Total pemasukan ${formatRupiahServer(ov.totalIncome)}, pengeluaran ${formatRupiahServer(ov.totalExpenses)}, dan arus uang bersih ${formatRupiahServer(ov.netCashFlow)}. ${summary.healthScore.recommendations[0] ?? ''}`;
  }

  return `Ringkasan bulan ${summary.selectedMonth}: Pemasukan tercatat ${formatRupiahServer(ov.totalIncome)}, pengeluaran bersih ${formatRupiahServer(ov.totalExpenses)}, dan arus uang ${formatRupiahServer(ov.netCashFlow)}. Kategori terbesar saat ini adalah ${topCat ? `${topCat.category} (${formatRupiahServer(topCat.totalSpent)})` : 'belum ada'}.`;
}

export async function askFinancialAssistant(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  summary: DashboardSummary;
  transactionsContext: Array<{
    date: string;
    merchant: string;
    amount: number;
    type: string;
    category: string;
    nature: string;
    description: string;
  }>;
}): Promise<{ answer: string; mode: 'ai' | 'deterministic'; note?: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      mode: 'deterministic',
      answer: buildDeterministicFallbackAnswer(params.question, params.summary),
      note: 'Dijawab oleh mesin analisis lokal karena layanan AI belum aktif.',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const compactContext = {
      selectedMonth: params.summary.selectedMonth,
      overview: params.summary.overview,
      topCategories: params.summary.spendingAnalysis.categories.slice(0, 8),
      top5Largest: params.summary.spendingAnalysis.top5Largest.map((t) => ({
        date: t.date,
        merchant: t.merchant,
        amount: t.amount,
        category: t.category,
        description: t.description,
      })),
      frequentMerchants: params.summary.spendingAnalysis.frequentMerchants,
      highestSpendMerchants: params.summary.spendingAnalysis.highestSpendMerchants,
      needsVsWants: {
        needTotal: params.summary.needsVsWants.needTotal,
        wantTotal: params.summary.needsVsWants.wantTotal,
        unclassifiedTotal: params.summary.needsVsWants.unclassifiedTotal,
        flexibleTotal: params.summary.needsVsWants.flexibleTotal,
      },
      insights: {
        topIncreases: params.summary.insights.topIncreases,
        habits: params.summary.insights.habits,
        totalRecurringMonthly: params.summary.insights.totalRecurringMonthly,
        recurringItems: params.summary.insights.recurringItems.slice(0, 8),
        recommendations: params.summary.insights.recommendations,
      },
      budgets: {
        totalBudgetStatus: params.summary.budgetManagement.totalBudgetStatus,
        categoryBudgets: params.summary.budgetManagement.categoryBudgets,
      },
      goals: params.summary.goals,
      healthScore: params.summary.healthScore,
      recentTransactionsSample: params.transactionsContext.slice(0, 50),
    };

    const systemInstruction = `Kamu adalah Asisten Keuangan Pribadi SAC Kasflow yang ramah, jujur, dan berbicara dalam bahasa Indonesia sehari-hari yang mudah dipahami orang awam (tanpa istilah akuntansi rumit).

ATURAN MUTLAK:
1. Gunakan HANYA angka dan fakta dari KONTEKS DATA NYATA yang diberikan. Jangan pernah mengarang transaksi, merchant, atau angka apa pun.
2. Selalu bedakan data pasti (transaksi aktual) dengan perkiraan/simulasi.
3. Jika data tidak mencukupi untuk menjawab pertanyaan tertentu, katakan dengan jujur apa data yang kurang.
4. Format semua nominal Rupiah sebagai "Rp 1.234.567" (tanpa desimal).
5. Berikan jawaban yang ringkas, jelas, terstruktur, dan sertakan langkah praktis yang bisa dilakukan pengguna.`;

    const conversationText = params.history
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'Pengguna' : 'Asisten'}: ${h.text}`)
      .join('\n');

    const prompt = `KONTEKS DATA KEUANGAN NYATA PENGGUNA:\n${JSON.stringify(compactContext)}\n\n${
      conversationText ? `RIWAYAT PERCAKAPAN:\n${conversationText}\n\n` : ''
    }PERTANYAAN PENGGUNA SAAT INI:\n${params.question}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const text = (response.text ?? '').trim();
    if (!text) {
      return {
        mode: 'deterministic',
        answer: buildDeterministicFallbackAnswer(params.question, params.summary),
      };
    }

    return {
      mode: 'ai',
      answer: text,
    };
  } catch (err) {
    console.error('Gemini assistant error:', err);
    return {
      mode: 'deterministic',
      answer: buildDeterministicFallbackAnswer(params.question, params.summary),
      note: 'Layanan AI sedang tidak terjangkau; jawaban disusun dari mesin perhitungan lokal berdasarkan data Anda.',
    };
  }
}
