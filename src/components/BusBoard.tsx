import React from 'react';
import { BusItem, BusState } from '../types';
import { BusTile } from './BusTile';
import { SlidersHorizontal } from 'lucide-react';

interface BusBoardProps {
  buses: BusItem[];
  onSetBusState: (busNumber: number, state: BusState) => void;
  isDarkTheme?: boolean;
  onOpenCustomModal?: () => void;
}

export const BusBoard: React.FC<BusBoardProps> = ({
  buses,
  onSetBusState,
  isDarkTheme = true,
  onOpenCustomModal,
}) => {
  if (buses.length === 0) {
    return (
      <div className="w-full h-full flex-1 p-6 flex flex-col items-center justify-center text-center select-none">
        <div className="max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-xl flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
            <SlidersHorizontal className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">No Buses Selected</h3>
            <p className="text-xs text-slate-400 mt-1">
              Select which buses are running today using presets or the custom roster.
            </p>
          </div>
          {onOpenCustomModal && (
            <button
              onClick={onOpenCustomModal}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-colors shadow-lg"
            >
              Choose Active Buses
            </button>
          )}
        </div>
      </div>
    );
  }

  // Dynamic grid scaling based on roster size so small custom rosters (e.g. 1, 9, 20) look great on TV
  let gridLayout = 'grid-cols-5 sm:grid-cols-8 md:grid-cols-10 max-w-[1920px]';
  if (buses.length <= 4) {
    gridLayout = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 max-w-2xl';
  } else if (buses.length <= 10) {
    gridLayout = 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 max-w-4xl';
  } else if (buses.length <= 20) {
    gridLayout = 'grid-cols-4 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-8 max-w-6xl';
  }

  return (
    <div className="w-full h-full flex-1 p-2 sm:p-4 overflow-y-auto select-none">
      <div className={`grid gap-2 sm:gap-2.5 lg:gap-3 mx-auto h-full auto-rows-fr ${gridLayout}`}>
        {buses.map((bus) => (
          <BusTile
            key={bus.busNumber}
            bus={bus}
            onSetState={onSetBusState}
            isDarkTheme={isDarkTheme}
          />
        ))}
      </div>
    </div>
  );
};


