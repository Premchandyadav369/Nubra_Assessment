import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OrderTicket } from '@/components/trading/OrderTicket';
import { DemoMarketProvider } from '@/services/marketDataProvider';
import { useTradingStore } from '@/stores/useTradingStore';

describe('OrderTicket End-to-End UI Flow', () => {
  beforeEach(() => {
    localStorage.clear();
    useTradingStore.getState().resetAccount();
  });

  it('lets a user review charges, preview an order, and confirm execution', async () => {
    const provider = new DemoMarketProvider();
    const reliance = (await provider.getInstrument('RELIANCE'))!;
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <OrderTicket instrument={reliance} />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Pre-Trade Risk Checklist/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Illustrative Charges/i).length).toBeGreaterThan(0);

    const reviewBtn = screen.getByRole('button', { name: /Review BUY Order/i });
    await user.click(reviewBtn);

    expect(screen.getByText(/Confirm Simulated BUY Order/i)).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: /Confirm BUY Order/i });
    await user.click(confirmBtn);

    expect(screen.getByText(/Order Submitted/i)).toBeInTheDocument();
    expect(useTradingStore.getState().account.orders.length).toBe(1);
    expect(useTradingStore.getState().account.orders[0].status).toBe('EXECUTED');
  });
});
