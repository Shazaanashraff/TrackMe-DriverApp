import React from 'react';
import { Vibration } from 'react-native';
import { render } from '@testing-library/react-native';
import ScanFeedbackBanner, { viewfinderColor } from '../ScanFeedbackBanner';
import { theme } from '../../../theme';

describe('ScanFeedbackBanner', () => {
  let vibrate: jest.SpyInstance;
  beforeEach(() => {
    vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
    vibrate.mockClear();
  });

  it('shows a tick and gives one short buzz for a recorded scan', () => {
    const { getByTestId, getByText } = render(<ScanFeedbackBanner variant="success" message="Ama · BOARD" />);
    expect(getByTestId('scan-feedback-icon-success')).toBeTruthy();
    expect(getByText('Ama · BOARD')).toBeTruthy();
    expect(vibrate).toHaveBeenCalledWith(40);
  });

  it('shows an alert icon and a double buzz for a refused scan', () => {
    const { getByTestId } = render(<ScanFeedbackBanner variant="error" message="Not enrolled" />);
    expect(getByTestId('scan-feedback-icon-error')).toBeTruthy();
    expect(vibrate).toHaveBeenCalledWith([0, 40, 80, 40]);
  });

  it('does not buzz for a scan saved to send later', () => {
    render(<ScanFeedbackBanner variant="warn" message="Saved" />);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('colours the viewfinder green or red by result', () => {
    expect(viewfinderColor('success')).toBe(theme.color.success.main);
    expect(viewfinderColor('error')).toBe(theme.color.danger.main);
    expect(viewfinderColor(null)).toBe(theme.color.white);
  });
});
